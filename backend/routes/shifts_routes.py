"""
Shifts Routes - إدارة الورديات وإغلاق الصندوق
"""
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from pydantic import BaseModel, ConfigDict
from typing import Optional, List, Dict
from datetime import datetime, timezone
import uuid
import logging

from .shared import (
    get_database, get_current_user, get_user_tenant_id,
    build_tenant_query, UserRole, OrderStatus, PaymentMethod, OrderType,
    iraq_date_from_utc, iraq_business_date_from_utc, get_business_day_start_hour,
    resolve_business_date, verify_password, shift_expense_query
)

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Shifts"])

def _safe_num(val, default=0):
    """Convert None/non-numeric values to a safe default for math operations.
    dict.get('key', 0) returns None when key exists with null value in MongoDB."""
    if val is None:
        return default
    try:
        return float(val)
    except (TypeError, ValueError):
        return default


# ==================== NOTIFICATION PREFERENCES (شفت / سلامة / …) ====================
DEFAULT_NOTIFICATION_PREFS = {
    "shift_close_report_whatsapp": True,   # إرسال تقرير الوردية بعد الإغلاق (المُوصى به)
    "shift_close_report_email": True,
    "shift_close_report_bell": True,
    "integrity_check_whatsapp": False,     # رسالة "فحص السلامة" على واتساب (مُعطَّل افتراضياً)
    "integrity_check_email": False,
    "integrity_check_bell": True,          # يبقى في الجرس فقط للمراجعة الفنية
}


async def _get_notification_prefs(db, tenant_id: Optional[str] = None) -> dict:
    """يقرأ تفضيلات الإشعارات من db.notification_preferences (per-tenant).
    يُدمج مع الافتراضيات ليضمن وجود كل المفاتيح."""
    q = {"id": "global"}
    if tenant_id:
        q["tenant_id"] = tenant_id
    doc = await db.notification_preferences.find_one(q, {"_id": 0}) or {}
    prefs = dict(DEFAULT_NOTIFICATION_PREFS)
    for k, v in doc.items():
        if k in prefs and isinstance(v, bool):
            prefs[k] = v
    return prefs


async def _send_shift_close_report(db, shift: dict, closing_record: dict, tenant_id: Optional[str]) -> None:
    """يُرسل تقرير إغلاق الوردية للمالك عبر واتساب + بريد + جرس (حسب التفضيلات).
    
    يحوي: الكاشير، الفرع، اليوم التشغيلي، إجمالي المبيعات، تفصيل حسب طريقة الدفع،
    النقد المتوقع، النقد الفعلي، المصاريف، الفرق (زيادة/نقص).

    🔒 Idempotency: يسجّل علامة `shift_close_report_sent_at` على الوردية بعد الإرسال.
    لن يُرسل مرة ثانية لنفس الوردية أبداً — يمنع تكرار الرسائل بعد إعادة تشغيل الخدمة
    أو مع تشغيل workers متعددة (طلب العميل أكتوبر 2026).
    """
    try:
        prefs = await _get_notification_prefs(db, tenant_id)
        if not (prefs.get("shift_close_report_whatsapp") or
                prefs.get("shift_close_report_email") or
                prefs.get("shift_close_report_bell")):
            return  # كل القنوات معطّلة

        # 🔒 حارس idempotency: لا نُرسل تقريراً لنفس الوردية مرتين
        shift_id = shift.get("id")
        if shift_id:
            try:
                fresh = await db.shifts.find_one(
                    {"id": shift_id},
                    {"_id": 0, "shift_close_report_sent_at": 1}
                )
                if fresh and fresh.get("shift_close_report_sent_at"):
                    logger.info(f"⏭️ shift_close_report already sent for {shift_id} at {fresh['shift_close_report_sent_at']} — skipping")
                    return
            except Exception:
                pass
        
        cashier = shift.get("cashier_name") or "غير معروف"
        branch = shift.get("branch_name") or closing_record.get("branch_name") or "غير محدد"
        biz_date = closing_record.get("business_date") or shift.get("business_date") or "-"
        total_sales = _safe_num(closing_record.get("total_sales"))
        cash_sales = _safe_num(closing_record.get("cash_sales"))
        card_sales = _safe_num(closing_record.get("card_sales"))
        credit_sales = _safe_num(closing_record.get("credit_sales"))
        delivery_sales = _safe_num(closing_record.get("delivery_sales"))
        expected_cash = _safe_num(closing_record.get("expected_cash"))
        actual_cash = _safe_num(closing_record.get("actual_cash") or closing_record.get("closing_cash"))
        total_expenses = _safe_num(closing_record.get("total_expenses"))
        diff = _safe_num(closing_record.get("difference"))
        orders_count = int(closing_record.get("orders_count") or 0)
        
        if diff > 0.5:
            diff_label = f"زيادة +{diff:,.0f}"
            diff_emoji = "📈"
        elif diff < -0.5:
            diff_label = f"نقص {diff:,.0f}"
            diff_emoji = "📉"
        else:
            diff_label = "مطابق ✓"
            diff_emoji = "✅"
        
        title = f"📊 تقرير إغلاق وردية — {cashier}"
        message = (
            f"👤 الكاشير: {cashier}\n"
            f"🏬 الفرع: {branch}\n"
            f"📅 اليوم التشغيلي: {biz_date}\n"
            f"🧾 عدد الطلبات: {orders_count}\n"
            f"\n💰 المبيعات:\n"
            f"  • نقدي: {cash_sales:,.0f}\n"
            f"  • بطاقة: {card_sales:,.0f}\n"
            f"  • آجل: {credit_sales:,.0f}\n"
            f"  • تطبيقات توصيل: {delivery_sales:,.0f}\n"
            f"  • الإجمالي: {total_sales:,.0f}\n"
            f"\n💵 النقد:\n"
            f"  • المتوقع: {expected_cash:,.0f}\n"
            f"  • الفعلي: {actual_cash:,.0f}\n"
            f"  • المصاريف: {total_expenses:,.0f}\n"
            f"  {diff_emoji} الفرق: {diff_label}"
        )
        
        try:
            from server import notify_owner_multichannel
            _delivery_result = await notify_owner_multichannel(
                title=title,
                message=message,
                severity="critical" if abs(diff) > (total_sales * 0.05) and total_sales > 0 else "info",
                category="shift",
                send_whatsapp=bool(prefs.get("shift_close_report_whatsapp")),
                send_email=bool(prefs.get("shift_close_report_email")),
                tenant_id=tenant_id,
                metadata={
                    "shift_id": shift.get("id"),
                    "cashier_id": shift.get("cashier_id"),
                    "cashier_name": cashier,
                    "branch_id": shift.get("branch_id"),
                    # 🏷️ Feb 2026: نُمرّر project_id ليظهر اسم المشروع الصحيح في رأس
                    #    رسالة الواتساب (بدل الاكتفاء بمشروع التينانت الافتراضي).
                    "project_id": shift.get("project_id") or closing_record.get("project_id"),
                    "business_date": biz_date,
                    "total_sales": total_sales,
                    "expected_cash": expected_cash,
                    "actual_cash": actual_cash,
                    "difference": diff,
                },
            )
            # 🔒 سجّل أن التقرير أُرسل — يمنع التكرار نهائياً حتى بعد إعادة التشغيل
            if shift_id:
                try:
                    await db.shifts.update_one(
                        {"id": shift_id},
                        {"$set": {"shift_close_report_sent_at": datetime.now(timezone.utc).isoformat()}}
                    )
                except Exception:
                    pass
            # 🧾 سجل تدقيق للـ SuperAdmin — بدون أي أرقام مالية (الخصوصية مكفولة)
            try:
                tenant_name = None
                if tenant_id:
                    _tn = await db.tenants.find_one({"id": tenant_id}, {"_id": 0, "name": 1})
                    tenant_name = (_tn or {}).get("name")
                wa_ok = bool(_delivery_result.get("whatsapp"))
                bell_ok = bool(_delivery_result.get("bell"))
                email_ok = bool(_delivery_result.get("email"))
                any_sent = wa_ok or bell_ok or email_ok
                audit_doc = {
                    "id": str(uuid.uuid4()),
                    "tenant_id": tenant_id,
                    "tenant_name": tenant_name,
                    "shift_id": shift.get("id"),
                    "cashier_name": cashier,
                    "branch_name": branch,
                    "business_date": biz_date,
                    # قنوات (success per channel) — بدون أي أرقام مالية
                    "channel_whatsapp": wa_ok,
                    "channel_email": email_ok,
                    "channel_bell": bell_ok,
                    "status": "delivered" if any_sent else "failed",
                    "whatsapp_recipients": int(_delivery_result.get("whatsapp_recipients", 0) or 0),
                    "email_recipients": int(_delivery_result.get("email_recipients", 0) or 0),
                    "error_reason": _delivery_result.get("whatsapp_skip_reason"),
                    "sent_at": datetime.now(timezone.utc).isoformat(),
                }
                await db.shift_report_audit.insert_one(audit_doc)
            except Exception as _ae:
                logger.warning(f"shift_report_audit insert failed: {_ae}")
        except Exception as _e:
            logger.warning(f"shift_close_report notify_owner_multichannel failed: {_e}")
            # في فشل كامل — سجّل failure في التدقيق أيضاً
            try:
                tenant_name = None
                if tenant_id:
                    _tn = await db.tenants.find_one({"id": tenant_id}, {"_id": 0, "name": 1})
                    tenant_name = (_tn or {}).get("name")
                await db.shift_report_audit.insert_one({
                    "id": str(uuid.uuid4()),
                    "tenant_id": tenant_id,
                    "tenant_name": tenant_name,
                    "shift_id": shift.get("id"),
                    "cashier_name": cashier,
                    "branch_name": branch,
                    "business_date": biz_date,
                    "channel_whatsapp": False,
                    "channel_email": False,
                    "channel_bell": False,
                    "status": "failed",
                    "whatsapp_recipients": 0,
                    "email_recipients": 0,
                    "error_reason": str(_e)[:200],
                    "sent_at": datetime.now(timezone.utc).isoformat(),
                })
            except Exception:
                pass
    except Exception as e:
        logger.warning(f"_send_shift_close_report failed: {e}")

# الأدوار التي لا تتعامل مع نقد المبيعات — رؤساء أقسام لا يجوز فتح وردية كاشير لهم
# (أمين مخزن، تصنيع/مطبخ، مشتريات، كول سنتر، محاسب). يمنع ظهور فروقات نقد وهمية في تقرير الورديات.
NON_CASHIER_ROLES = {
    "warehouse_keeper", "manufacturer", "purchasing",
    "call_center", "kitchen", "chef", "accountant",
}

# الكابتن يعمل تحت وردية الكاشير المرتبط به ولا يفتح وردية منفصلة
CAPTAIN_ROLES = {"captain"}

# الأدوار التي لا تظهر ورديتها في تقرير إغلاق الصندوق (تُعرض ورديات الكاشير حصراً)
NON_CASHIER_SHIFT_ROLES = NON_CASHIER_ROLES | CAPTAIN_ROLES

def _can_open_shift(role: str) -> bool:
    """يُسمح بفتح وردية للأدوار التي تتعامل مع نقد المبيعات فقط (كاشير/مشرف...).
    رؤساء الأقسام (مخزن/تصنيع/مطبخ/مشتريات) والكابتن مستثنون."""
    r = (role or "").strip().lower()
    return r not in NON_CASHIER_ROLES and r not in CAPTAIN_ROLES

def _shift_open_block_reason(role: str):
    """سبب منع فتح وردية (أو None إن كان مسموحاً). الكابتن يعمل تحت وردية الكاشير."""
    r = (role or "").strip().lower()
    if r in CAPTAIN_ROLES:
        return "الكابتن يعمل تحت وردية الكاشير المرتبط به — لا تُفتح له وردية منفصلة"
    if r in NON_CASHIER_ROLES:
        return "هذا الحساب رئيس قسم ولا يتعامل مع نقد المبيعات — لا تُفتح له وردية"
    return None

def _norm_name(n: str) -> str:
    """توحيد اسم الكاشير للمقارنة (إزالة الفراغات الزائدة + توحيد الحالة)."""
    return " ".join((n or "").strip().split()).lower()

def _conflict_msg(other: dict) -> str:
    return (
        f"يوجد وردية مفتوحة بالفعل في هذا الفرع باسم «{other.get('cashier_name') or ''}» — "
        "يجب إغلاق صندوقها أولاً قبل فتح وردية جديدة."
    )

async def _open_shift_conflict(db, tenant_id, branch_id, cashier_id, cashier_name):
    """يمنع ازدواج الورديات: لا تُفتح وردية جديدة إذا وُجدت وردية مفتوحة بنفس الاسم.
    آمن على العمل الجاري: لا يمسّ أي شفت/طلب/مبيعة قائمة — يتحقق فقط لحظة فتح شفت جديد.
    يُرجع (own, other):
      - own: وردية مفتوحة لنفس الكاشير (نفس المعرّف) — ليست تعارضاً، تُعاد كـ was_existing.
      - other: وردية مفتوحة بنفس الاسم لكن بمعرّف مختلف (السبب الجذري للازدواج) — تمنع الفتح.
    ملاحظة: لا نحظر حسب الفرع وحده حتى لا نعطّل الفروع التي تشغّل أكثر من كاشير باسم مختلف.
    """
    q = {"status": "open"}
    if tenant_id:
        q["tenant_id"] = tenant_id
    open_shifts = await db.shifts.find(
        q, {"_id": 0, "id": 1, "cashier_id": 1, "cashier_name": 1, "branch_id": 1, "started_at": 1}
    ).to_list(length=None)
    own = None
    other = None
    nn = _norm_name(cashier_name)
    for s in open_shifts:
        if cashier_id and s.get("cashier_id") == cashier_id:
            own = own or s
            continue
        if nn and _norm_name(s.get("cashier_name")) == nn:
            other = other or s
    return own, other

async def _get_pending_captain_cash(db, shift_id, tenant_id):
    """يُرجع تجميع نقد الكباتن غير المُسلَّم (held) لوردية معيّنة: قائمة لكل كابتن + الإجمالي."""
    q = {"shift_id": shift_id, "captain_id": {"$ne": None}, "captain_cash_status": "held"}
    if tenant_id:
        q["tenant_id"] = tenant_id
    held = await db.orders.find(
        q, {"_id": 0, "captain_id": 1, "captain_name": 1, "total": 1}).to_list(length=None)
    by_cap = {}
    for o in held:
        cid = o.get("captain_id")
        if cid not in by_cap:
            by_cap[cid] = {"captain_id": cid, "captain_name": o.get("captain_name"), "amount": 0.0, "count": 0}
        by_cap[cid]["amount"] += float(o.get("total") or 0)
        by_cap[cid]["count"] += 1
    return list(by_cap.values()), sum(c["amount"] for c in by_cap.values())

async def _ensure_captains_settled(db, shift_id, tenant_id):
    """يمنع إغلاق وردية الكاشير إذا بقي نقد كابتن غير مُسلَّم (HTTP 409)."""
    captains, total = await _get_pending_captain_cash(db, shift_id, tenant_id)
    if captains:
        raise HTTPException(status_code=409, detail={
            "code": "CAPTAIN_CASH_PENDING",
            "message": "لا يمكن إغلاق الوردية — يوجد كباتن لم يسلّموا نقدهم بعد. حصّل المبالغ أولاً من قسم إدارة الطلبات والكابتن.",
            "captains": captains,
            "total_pending": total,
        })


# ==================== MODELS ====================
class ShiftCreate(BaseModel):
    cashier_id: str
    branch_id: str
    opening_cash: float

class ShiftClose(BaseModel):
    closing_cash: float
    notes: Optional[str] = None

class CashRegisterClose(BaseModel):
    denominations: Dict[str, int] = {}
    notes: Optional[str] = None
    branch_id: Optional[str] = None
    shift_id: Optional[str] = None  # ⭐ استهداف وردية محددة بدقة (الوردية المعروضة في نافذة الإغلاق)
    force_close_without_count: Optional[bool] = False  # تجاوز فحص الجرد (للمالك/المدير)
    force_close_with_discrepancy: Optional[bool] = False  # موافقة المدير على فرق نقدي كبير (تقرير الأمان #9)
    manager_email: Optional[str] = None  # اعتماد المدير للفرق النقدي الكبير
    manager_password: Optional[str] = None

class ShiftResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    cashier_id: str
    cashier_name: str = ""
    branch_id: Optional[str] = None
    opening_cash: Optional[float] = 0.0
    closing_cash: Optional[float] = None
    expected_cash: Optional[float] = None
    cash_difference: Optional[float] = None
    total_sales: float = 0.0
    total_cost: float = 0.0
    gross_profit: float = 0.0
    total_orders: int = 0
    started_at: Optional[str] = None
    card_sales: float = 0.0
    cash_sales: float = 0.0
    credit_sales: float = 0.0
    delivery_app_sales: Dict[str, float] = {}
    driver_sales: float = 0.0
    total_expenses: float = 0.0
    net_profit: float = 0.0
    started_at: str
    ended_at: Optional[str] = None
    status: str
    denominations: Optional[Dict[str, int]] = None
    cancelled_orders: int = 0
    cancelled_amount: float = 0.0
    discounts_total: float = 0.0
    business_date: Optional[str] = None
    # استلام نقد الشفت (إيداع تلقائي في الخزينة)
    received_at: Optional[str] = None
    received_by: Optional[str] = None
    received_amount: Optional[float] = None
    received_external_expenses: Optional[float] = None
    received_net_deposit: Optional[float] = None

# ==================== SHIFT CRUD ====================
@router.post("/shifts", response_model=ShiftResponse)
async def open_shift(shift: ShiftCreate, current_user: dict = Depends(get_current_user)):
    """فتح وردية جديدة"""
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    cashier = await db.users.find_one({"id": shift.cashier_id}, {"_id": 0, "password": 0})
    if not cashier:
        raise HTTPException(status_code=404, detail="الكاشير غير موجود")

    _block = _shift_open_block_reason(cashier.get("role", ""))
    if _block:
        raise HTTPException(status_code=400, detail=_block)

    # 🚫 منع ازدواج الورديات: وردية واحدة مفتوحة لكل فرع/كاشير (يمنع مضاعفة المبيعات في التقارير)
    own, other = await _open_shift_conflict(db, tenant_id, shift.branch_id, shift.cashier_id, cashier.get("full_name"))
    if own:
        raise HTTPException(status_code=400, detail="يوجد شفت مفتوح بالفعل لهذا الكاشير")
    if other:
        raise HTTPException(status_code=400, detail=_conflict_msg(other))
    
    # اليوم التشغيلي مع ساعة بداية اليوم (شفت الفجر يُنسب لليوم السابق)
    _biz_start_hour = await get_business_day_start_hour(tenant_id)
    shift_doc = {
        "id": str(uuid.uuid4()),
        "cashier_id": shift.cashier_id,
        "cashier_name": cashier["full_name"],
        "branch_id": shift.branch_id,
        "opening_cash": shift.opening_cash,
        "closing_cash": None,
        "expected_cash": shift.opening_cash,
        "cash_difference": None,
        "total_sales": 0.0,
        "total_cost": 0.0,
        "gross_profit": 0.0,
        "total_orders": 0,
        "card_sales": 0.0,
        "cash_sales": 0.0,
        "credit_sales": 0.0,
        "delivery_app_sales": {},
        "total_expenses": 0.0,
        "net_profit": 0.0,
        "started_at": datetime.now(timezone.utc).isoformat(),
        "ended_at": None,
        "status": "open",
        "business_date": iraq_business_date_from_utc(start_hour=_biz_start_hour)
    }
    if tenant_id:
        shift_doc["tenant_id"] = tenant_id
    await db.shifts.insert_one(shift_doc)
    del shift_doc["_id"]
    return shift_doc

@router.get("/shifts/current")
async def get_current_shift(branch_id: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    """جلب الوردية الحالية - المالك/المدير يرى وردية الكاشير النشط"""
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    user_role = current_user.get("role", "")
    is_owner = user_role in ["admin", "general_manager", "super_admin", "manager", "branch_manager"]
    
    if is_owner:
        # المالك/المدير: البحث عن أي وردية مفتوحة للفرع المحدد
        target_branch = branch_id or current_user.get("branch_id")
        shift_query = {"status": "open"}
        if tenant_id:
            shift_query["tenant_id"] = tenant_id
        if target_branch:
            shift_query["branch_id"] = target_branch
        
        # أولاً ابحث عن وردية كاشير (ليست وردية المالك نفسه)
        cashier_shift_query = {**shift_query, "cashier_id": {"$ne": current_user["id"]}}
        shift = await db.shifts.find_one(cashier_shift_query, {"_id": 0})
        
        # إذا لم توجد وردية كاشير، ابحث عن أي وردية مفتوحة
        if not shift:
            shift = await db.shifts.find_one(shift_query, {"_id": 0})
        
        return shift
    else:
        # الكاشير: ورديته فقط
        shift_query = {"cashier_id": current_user["id"], "status": "open"}
        if tenant_id:
            shift_query["tenant_id"] = tenant_id
        shift = await db.shifts.find_one(shift_query, {"_id": 0})
        return shift

@router.get("/shifts/cashiers-list")
async def get_cashiers_list(branch_id: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    """جلب قائمة الكاشيرية مع حالة ورديتهم (نشط/غير نشط) - يدعم فلتر الفرع"""
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    
    user_role = current_user.get("role", "")
    if user_role not in ["admin", "general_manager", "super_admin", "manager", "branch_manager"]:
        raise HTTPException(status_code=403, detail="غير مصرح")
    
    query = {"role": "cashier", "is_active": {"$ne": False}}
    if tenant_id:
        query["tenant_id"] = tenant_id
    if branch_id:
        query["branch_id"] = branch_id
    
    cashiers = await db.users.find(query, {"_id": 0, "password": 0}).to_list(length=None)
    
    # جلب أسماء الفروع
    branch_ids = list(set(c.get("branch_id") for c in cashiers if c.get("branch_id")))
    branches_lookup = {}
    if branch_ids:
        branches = await db.branches.find({"id": {"$in": branch_ids}}, {"_id": 0, "id": 1, "name": 1}).to_list(length=None)
        branches_lookup = {b["id"]: b["name"] for b in branches}
    
    # إضافة حالة الوردية واسم الفرع لكل كاشير
    for cashier in cashiers:
        shift_query = {"cashier_id": cashier["id"], "status": "open"}
        if tenant_id:
            shift_query["tenant_id"] = tenant_id
        active_shift = await db.shifts.find_one(shift_query, {"_id": 0, "id": 1, "started_at": 1, "branch_id": 1})
        cashier["has_active_shift"] = active_shift is not None
        if active_shift:
            cashier["shift_id"] = active_shift.get("id")
        cashier["branch_name"] = branches_lookup.get(cashier.get("branch_id", ""), "")
    
    return cashiers

class OpenShiftForCashier(BaseModel):
    cashier_id: str
    branch_id: Optional[str] = None
    opening_cash: float = 0.0


class QuickOpenShift(BaseModel):
    opening_cash: float = 0.0
    branch_id: Optional[str] = None

@router.post("/shifts/open")
async def quick_open_shift(data: QuickOpenShift, current_user: dict = Depends(get_current_user)):
    """فتح وردية سريعة - للمالك أو الكاشير"""
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    user_id = current_user["id"]

    # 🚫 رؤساء الأقسام والكابتن لا يفتح لهم وردية كاشير منفصلة
    _block = _shift_open_block_reason(current_user.get("role", ""))
    if _block:
        return {"shift": None, "was_existing": False, "blocked": True, "message": _block}
    
    branch_id = data.branch_id or current_user.get("branch_id")
    if not branch_id:
        branch_query = {"tenant_id": tenant_id} if tenant_id else {}
        branch = await db.branches.find_one(branch_query, {"_id": 0, "id": 1})
        branch_id = branch["id"] if branch else None
    
    # 🚫 منع ازدواج الورديات: لا تُفتح وردية بنفس اسم كاشير له وردية مفتوحة
    own, other = await _open_shift_conflict(db, tenant_id, branch_id, user_id, current_user.get("full_name") or current_user.get("username", ""))
    if own:
        return {"shift": own, "was_existing": True, "message": "وردية مفتوحة بالفعل"}
    if other:
        return {"shift": None, "was_existing": False, "blocked": True, "message": _conflict_msg(other)}
    
    shift_doc = {
        "id": str(uuid.uuid4()),
        "cashier_id": user_id,
        "cashier_name": current_user.get("full_name") or current_user.get("username", ""),
        "branch_id": branch_id,
        "opening_cash": data.opening_cash,
        "closing_cash": None,
        "expected_cash": data.opening_cash,
        "cash_difference": None,
        "total_sales": 0.0,
        "total_cost": 0.0,
        "gross_profit": 0.0,
        "total_orders": 0,
        "card_sales": 0.0,
        "cash_sales": 0.0,
        "credit_sales": 0.0,
        "delivery_app_sales": {},
        "driver_sales": 0.0,
        "total_expenses": 0.0,
        "net_profit": 0.0,
        "started_at": datetime.now(timezone.utc).isoformat(),
        "ended_at": None,
        "status": "open",
        "opened_by": user_id,
        "opened_by_name": current_user.get("full_name", ""),
        "business_date": iraq_business_date_from_utc(start_hour=await get_business_day_start_hour(tenant_id))
    }
    if tenant_id:
        shift_doc["tenant_id"] = tenant_id
    
    await db.shifts.insert_one(shift_doc)
    del shift_doc["_id"]
    
    return {"shift": shift_doc, "was_existing": False, "message": "تم فتح الوردية"}

@router.post("/shifts/open-for-cashier")
async def open_shift_for_cashier(data: OpenShiftForCashier, current_user: dict = Depends(get_current_user)):
    """المالك يفتح وردية لكاشير محدد"""
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    
    user_role = current_user.get("role", "")
    if user_role not in ["admin", "general_manager", "super_admin", "manager", "branch_manager"]:
        raise HTTPException(status_code=403, detail="غير مصرح - فقط المدير يمكنه فتح وردية لكاشير")
    
    cashier = await db.users.find_one({"id": data.cashier_id}, {"_id": 0, "password": 0})
    if not cashier:
        raise HTTPException(status_code=404, detail="الكاشير غير موجود")

    # 🚫 لا يمكن فتح وردية لرئيس قسم أو لكابتن
    _block = _shift_open_block_reason(cashier.get("role", ""))
    if _block:
        raise HTTPException(status_code=400, detail=_block)

    branch_id = data.branch_id or current_user.get("branch_id")
    if not branch_id:
        branch_query = {"tenant_id": tenant_id} if tenant_id else {}
        branch = await db.branches.find_one(branch_query, {"_id": 0, "id": 1})
        branch_id = branch["id"] if branch else None

    # 🚫 منع ازدواج الورديات: لا تُفتح وردية بنفس اسم كاشير له وردية مفتوحة
    own, other = await _open_shift_conflict(db, tenant_id, branch_id, data.cashier_id, cashier.get("full_name") or cashier.get("username", ""))
    if own:
        return {"shift": own, "was_existing": True, "message": "يوجد وردية مفتوحة بالفعل لهذا الكاشير"}
    if other:
        return {"shift": None, "was_existing": False, "blocked": True, "message": _conflict_msg(other)}
    
    shift_doc = {
        "id": str(uuid.uuid4()),
        "cashier_id": data.cashier_id,
        "cashier_name": cashier.get("full_name") or cashier.get("username", ""),
        "branch_id": branch_id,
        "opening_cash": data.opening_cash,
        "closing_cash": None,
        "expected_cash": data.opening_cash,
        "cash_difference": None,
        "total_sales": 0.0,
        "total_cost": 0.0,
        "gross_profit": 0.0,
        "total_orders": 0,
        "card_sales": 0.0,
        "cash_sales": 0.0,
        "credit_sales": 0.0,
        "delivery_app_sales": {},
        "driver_sales": 0.0,
        "total_expenses": 0.0,
        "net_profit": 0.0,
        "started_at": datetime.now(timezone.utc).isoformat(),
        "ended_at": None,
        "status": "open",
        "opened_by": current_user["id"],
        "opened_by_name": current_user.get("full_name", ""),
        "business_date": iraq_business_date_from_utc(start_hour=await get_business_day_start_hour(tenant_id))
    }
    if tenant_id:
        shift_doc["tenant_id"] = tenant_id
    
    await db.shifts.insert_one(shift_doc)
    del shift_doc["_id"]
    
    return {"shift": shift_doc, "was_existing": False, "message": f"تم فتح وردية باسم {cashier.get('full_name', '')}"}

@router.post("/shifts/auto-open")
async def auto_open_shift(current_user: dict = Depends(get_current_user)):
    """فتح وردية تلقائياً للكاشير عند تسجيل الدخول - المالك/المدير لا يفتح وردية تلقائياً"""
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    user_role = current_user.get("role", "")
    is_owner = user_role in ["admin", "general_manager", "super_admin", "manager", "branch_manager"]
    
    if is_owner:
        # المالك: البحث عن وردية كاشير مفتوحة بدلاً من إنشاء واحدة
        shift_query = {"status": "open"}
        if tenant_id:
            shift_query["tenant_id"] = tenant_id
        branch_id = current_user.get("branch_id")
        if branch_id:
            shift_query["branch_id"] = branch_id
        
        existing = await db.shifts.find_one(
            {**shift_query, "cashier_id": {"$ne": current_user["id"]}}, 
            {"_id": 0}
        )
        if not existing:
            existing = await db.shifts.find_one(shift_query, {"_id": 0})
        
        if existing:
            return {"shift": existing, "was_existing": True, "message": "وردية مفتوحة بالفعل"}
        else:
            raise HTTPException(status_code=404, detail="لا توجد وردية مفتوحة - يرجى فتح وردية لكاشير")
    
    # كاشير عادي: فتح وردية تلقائياً
    # 🚫 رؤساء الأقسام والكابتن لا تُفتح لهم وردية تلقائياً
    _block = _shift_open_block_reason(user_role)
    if _block:
        return {"shift": None, "was_existing": False, "blocked": True, "message": _block}

    branch_id = current_user.get("branch_id")
    if not branch_id:
        branch_query = {"tenant_id": tenant_id} if tenant_id else {}
        branch = await db.branches.find_one(branch_query, {"_id": 0, "id": 1})
        branch_id = branch["id"] if branch else None

    # 🚫 منع ازدواج الورديات: لا تُفتح وردية بنفس اسم كاشير له وردية مفتوحة
    own, other = await _open_shift_conflict(db, tenant_id, branch_id, current_user["id"], current_user.get("full_name") or current_user.get("username", ""))
    if own:
        return {"shift": own, "was_existing": True, "message": "وردية مفتوحة بالفعل"}
    if other:
        return {"shift": None, "was_existing": False, "blocked": True, "message": _conflict_msg(other)}
    
    if not branch_id:
        default_branch = {
            "id": str(uuid.uuid4()),
            "name": "الفرع الرئيسي",
            "address": "",
            "phone": "",
            "is_active": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        if tenant_id:
            default_branch["tenant_id"] = tenant_id
        await db.branches.insert_one(default_branch)
        branch_id = default_branch["id"]
    
    shift_doc = {
        "id": str(uuid.uuid4()),
        "cashier_id": current_user["id"],
        "cashier_name": current_user.get("full_name") or current_user.get("username"),
        "branch_id": branch_id,
        "opening_cash": 0.0,
        "closing_cash": None,
        "expected_cash": 0.0,
        "cash_difference": None,
        "total_sales": 0.0,
        "total_cost": 0.0,
        "gross_profit": 0.0,
        "total_orders": 0,
        "card_sales": 0.0,
        "cash_sales": 0.0,
        "credit_sales": 0.0,
        "delivery_app_sales": {},
        "driver_sales": 0.0,
        "total_expenses": 0.0,
        "net_profit": 0.0,
        "started_at": datetime.now(timezone.utc).isoformat(),
        "ended_at": None,
        "status": "open",
        "business_date": iraq_business_date_from_utc(start_hour=await get_business_day_start_hour(tenant_id))
    }
    
    if tenant_id:
        shift_doc["tenant_id"] = tenant_id
    
    await db.shifts.insert_one(shift_doc)
    del shift_doc["_id"]
    
    return {"shift": shift_doc, "was_existing": False, "message": "تم فتح وردية جديدة تلقائياً"}

# ==================== ربط الكابتن بوردية الكاشير ====================
class CaptainLinkPayload(BaseModel):
    captain_id: str

@router.get("/shifts/available-captains")
async def get_available_captains(branch_id: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    """قائمة مستخدمي دور الكابتن (للكاشير/المدير لربطهم بالوردية) مع حالة الربط الحالية."""
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    q = {"role": "captain", "is_active": {"$ne": False}}
    if tenant_id:
        q["tenant_id"] = tenant_id
    captains = await db.users.find(q, {"_id": 0, "password": 0}).to_list(length=None)
    target_branch = branch_id or current_user.get("branch_id")
    if target_branch:
        captains = [c for c in captains if not c.get("branch_id") or c.get("branch_id") == target_branch]
    links = await db.captain_shift_links.find(
        {"active": True, **({"tenant_id": tenant_id} if tenant_id else {})}, {"_id": 0}
    ).to_list(length=None)
    linked_map = {lk["captain_id"]: lk for lk in links}
    for c in captains:
        link = linked_map.get(c["id"])
        c["linked_shift_id"] = link.get("shift_id") if link else None
        c["linked_cashier_name"] = link.get("cashier_name") if link else None
    return captains

@router.post("/shifts/{shift_id}/link-captain")
async def link_captain_to_shift(shift_id: str, payload: CaptainLinkPayload, current_user: dict = Depends(get_current_user)):
    """ربط كابتن بوردية كاشير مفتوحة — يقوم به الكاشير صاحب الوردية أو المدير."""
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    shift = await db.shifts.find_one({"id": shift_id}, {"_id": 0})
    if not shift or shift.get("status") != "open":
        raise HTTPException(status_code=404, detail="الوردية غير موجودة أو مغلقة")
    role = current_user.get("role", "")
    is_manager = role in ["admin", "general_manager", "super_admin", "manager", "branch_manager", "owner"]
    if not is_manager and shift.get("cashier_id") != current_user["id"]:
        raise HTTPException(status_code=403, detail="يمكن فقط لصاحب الوردية أو المدير ربط كابتن")
    captain = await db.users.find_one({"id": payload.captain_id}, {"_id": 0, "password": 0})
    if not captain:
        raise HTTPException(status_code=404, detail="الكابتن غير موجود")
    if (captain.get("role") or "").strip().lower() != "captain":
        raise HTTPException(status_code=400, detail="هذا المستخدم ليس كابتن")
    captain_name = captain.get("full_name") or captain.get("username", "")
    now = datetime.now(timezone.utc).isoformat()
    # إلغاء أي ربط سابق نشط لهذا الكابتن + إزالته من أي وردية أخرى
    await db.captain_shift_links.update_many(
        {"captain_id": payload.captain_id, "active": True, **({"tenant_id": tenant_id} if tenant_id else {})},
        {"$set": {"active": False, "unlinked_at": now}})
    await db.shifts.update_many(
        {"id": {"$ne": shift_id}}, {"$pull": {"linked_captains": {"captain_id": payload.captain_id}}})
    link_doc = {
        "id": str(uuid.uuid4()), "captain_id": payload.captain_id, "captain_name": captain_name,
        "shift_id": shift_id, "cashier_id": shift.get("cashier_id"), "cashier_name": shift.get("cashier_name"),
        "branch_id": shift.get("branch_id"), "active": True, "linked_at": now, "linked_by": current_user["id"],
    }
    if tenant_id:
        link_doc["tenant_id"] = tenant_id
    await db.captain_shift_links.insert_one(link_doc)
    await db.shifts.update_one({"id": shift_id}, {"$pull": {"linked_captains": {"captain_id": payload.captain_id}}})
    await db.shifts.update_one(
        {"id": shift_id},
        {"$push": {"linked_captains": {"captain_id": payload.captain_id, "captain_name": captain_name, "linked_at": now}}})
    return {"success": True, "message": f"تم ربط الكابتن {captain_name} بالوردية",
            "captain_id": payload.captain_id, "captain_name": captain_name}

@router.post("/shifts/{shift_id}/unlink-captain")
async def unlink_captain_from_shift(shift_id: str, payload: CaptainLinkPayload, current_user: dict = Depends(get_current_user)):
    """فصل كابتن عن وردية كاشير."""
    db = get_database()
    shift = await db.shifts.find_one({"id": shift_id}, {"_id": 0})
    if not shift:
        raise HTTPException(status_code=404, detail="الوردية غير موجودة")
    role = current_user.get("role", "")
    is_manager = role in ["admin", "general_manager", "super_admin", "manager", "branch_manager", "owner"]
    if not is_manager and shift.get("cashier_id") != current_user["id"]:
        raise HTTPException(status_code=403, detail="غير مصرح")
    now = datetime.now(timezone.utc).isoformat()
    await db.captain_shift_links.update_many(
        {"captain_id": payload.captain_id, "shift_id": shift_id, "active": True},
        {"$set": {"active": False, "unlinked_at": now}})
    await db.shifts.update_one(
        {"id": shift_id}, {"$pull": {"linked_captains": {"captain_id": payload.captain_id}}})
    return {"success": True, "message": "تم فصل الكابتن عن الوردية"}

@router.get("/captain/my-shift")
async def get_my_captain_shift(current_user: dict = Depends(get_current_user)):
    """للكابتن: جلب وردية الكاشير المرتبط بها حالياً (لإنشاء الطلبات عليها)."""
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    link = await db.captain_shift_links.find_one(
        {"captain_id": current_user["id"], "active": True, **({"tenant_id": tenant_id} if tenant_id else {})},
        {"_id": 0})
    if not link:
        return {"linked": False, "shift": None, "message": "لم يربطك أي كاشير بورديته بعد"}
    shift = await db.shifts.find_one({"id": link["shift_id"]}, {"_id": 0})
    if not shift or shift.get("status") != "open":
        await db.captain_shift_links.update_one({"id": link["id"]}, {"$set": {"active": False}})
        return {"linked": False, "shift": None, "message": "وردية الكاشير المرتبط أُغلقت"}
    return {"linked": True, "shift": shift, "cashier_name": shift.get("cashier_name"),
            "cashier_id": shift.get("cashier_id")}

# ==================== إدارة الطلبات والكابتن (التحصيل) ====================
class CaptainCollectPayload(BaseModel):
    shift_id: str
    captain_id: str

@router.get("/captains/shift-summary")
async def get_captains_shift_summary(shift_id: Optional[str] = None, branch_id: Optional[str] = None,
                                     current_user: dict = Depends(get_current_user)):
    """ملخص الكباتن لوردية مفتوحة: لكل كابتن كم باع / كم سلّم (مُحصّل) / كم متبقٍ معه (نقد غير مُسلَّم)."""
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    # حلّ الوردية: المُمرَّرة، أو وردية الكاشير الحالي، أو أحدث وردية مفتوحة في الفرع
    if not shift_id:
        sq = {"status": "open"}
        if tenant_id:
            sq["tenant_id"] = tenant_id
        role = current_user.get("role", "")
        if role not in ["admin", "general_manager", "super_admin", "manager", "branch_manager", "owner"]:
            sq["cashier_id"] = current_user["id"]
        elif branch_id:
            sq["branch_id"] = branch_id
        sh = await db.shifts.find_one(sq, {"_id": 0, "id": 1}, sort=[("started_at", -1)])
        shift_id = sh["id"] if sh else None
    if not shift_id:
        return {"shift_id": None, "captains": [], "totals": {"sold": 0, "handed": 0, "pending": 0}}

    q = {"shift_id": shift_id, "captain_id": {"$ne": None},
         "status": {"$nin": ["cancelled", "canceled", "deleted", "refunded"]}}
    if tenant_id:
        q["tenant_id"] = tenant_id
    orders = await db.orders.find(
        q, {"_id": 0, "captain_id": 1, "captain_name": 1, "total": 1, "payment_method": 1,
            "captain_cash_status": 1, "order_number": 1, "order_type": 1, "created_at": 1}).to_list(length=None)

    by_cap = {}
    for o in orders:
        cid = o.get("captain_id")
        if cid not in by_cap:
            by_cap[cid] = {"captain_id": cid, "captain_name": o.get("captain_name"),
                           "sold": 0.0, "handed": 0.0, "pending": 0.0,
                           "orders_count": 0, "pending_count": 0, "orders": []}
        c = by_cap[cid]
        amt = float(o.get("total") or 0)
        c["sold"] += amt
        c["orders_count"] += 1
        is_cash = o.get("payment_method") == "cash"
        if is_cash and o.get("captain_cash_status") == "held":
            c["pending"] += amt
            c["pending_count"] += 1
        elif is_cash and o.get("captain_cash_status") == "collected":
            c["handed"] += amt
        c["orders"].append({
            "order_number": o.get("order_number"), "order_type": o.get("order_type"),
            "total": amt, "payment_method": o.get("payment_method"),
            "captain_cash_status": o.get("captain_cash_status"), "created_at": o.get("created_at")})
    captains = list(by_cap.values())
    totals = {
        "sold": sum(c["sold"] for c in captains),
        "handed": sum(c["handed"] for c in captains),
        "pending": sum(c["pending"] for c in captains),
    }
    return {"shift_id": shift_id, "captains": captains, "totals": totals}

@router.post("/captains/collect")
async def collect_captain_cash(payload: CaptainCollectPayload, current_user: dict = Depends(get_current_user)):
    """الكاشير يؤكّد استلام نقد الكابتن → تُعلَّم طلباته النقدية 'مُحصّلة' (تدخل ضمن درج الكاشير عند الإغلاق)."""
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    shift = await db.shifts.find_one({"id": payload.shift_id}, {"_id": 0})
    if not shift or shift.get("status") != "open":
        raise HTTPException(status_code=404, detail="الوردية غير موجودة أو مغلقة")
    role = current_user.get("role", "")
    is_manager = role in ["admin", "general_manager", "super_admin", "manager", "branch_manager", "owner"]
    if not is_manager and shift.get("cashier_id") != current_user["id"]:
        raise HTTPException(status_code=403, detail="فقط كاشير الوردية أو المدير يؤكّد الاستلام")
    q = {"shift_id": payload.shift_id, "captain_id": payload.captain_id,
         "payment_method": "cash", "captain_cash_status": "held"}
    if tenant_id:
        q["tenant_id"] = tenant_id
    held = await db.orders.find(q, {"_id": 0, "total": 1}).to_list(length=None)
    collected_amount = sum(float(o.get("total") or 0) for o in held)
    now = datetime.now(timezone.utc).isoformat()
    res = await db.orders.update_many(q, {"$set": {
        "captain_cash_status": "collected",
        "captain_cash_collected_by": current_user["id"],
        "captain_cash_collected_by_name": current_user.get("full_name") or current_user.get("username", ""),
        "captain_cash_collected_at": now,
    }})
    return {"success": True, "collected_orders": res.modified_count, "collected_amount": collected_amount,
            "message": f"تم تأكيد استلام {collected_amount:,.0f} د.ع من الكابتن ({res.modified_count} طلب)"}

@router.post("/shifts/cleanup-non-cashier")
async def cleanup_non_cashier_shifts(current_user: dict = Depends(get_current_user)):
    """حذف الورديات التي فُتحت خطأً لرؤساء الأقسام (مخزن/تصنيع/مطبخ/مشتريات) — للمالك/المدير فقط.
    تُزيل الفروقات النقدية الوهمية من تقرير الورديات."""
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    if current_user.get("role", "") not in ["admin", "general_manager", "super_admin", "manager", "branch_manager", "owner"]:
        raise HTTPException(status_code=403, detail="غير مصرح")

    user_query = {"role": {"$in": list(NON_CASHIER_ROLES)}}
    if tenant_id:
        user_query["tenant_id"] = tenant_id
    non_cashier_users = await db.users.find(user_query, {"_id": 0, "id": 1, "full_name": 1, "role": 1}).to_list(length=None)
    non_cashier_ids = [u["id"] for u in non_cashier_users]

    if not non_cashier_ids:
        return {"deleted": 0, "users": [], "message": "لا توجد ورديات لرؤساء أقسام"}

    del_query = {"cashier_id": {"$in": non_cashier_ids}}
    if tenant_id:
        del_query["tenant_id"] = tenant_id
    # عيّنة قبل الحذف لإظهارها في الرد
    affected = await db.shifts.find(del_query, {"_id": 0, "cashier_name": 1, "role": 1}).to_list(length=None)
    result = await db.shifts.delete_many(del_query)
    # ⭐ حذف سجلات الإغلاق (cash_register_closings) لرؤساء الأقسام أيضاً —
    # لأن بطاقات تقرير الإغلاق تُقرأ من هذه المجموعة وليست من shifts،
    # فبقاؤها يُبقي فروقات الزيادة/النقص الوهمية ويُفسد الإجمالي.
    closings_result = await db.cash_register_closings.delete_many(del_query)
    return {
        "deleted": result.deleted_count,
        "deleted_closings": closings_result.deleted_count,
        "users": [{"name": u.get("full_name"), "role": u.get("role")} for u in non_cashier_users],
        "affected_shifts": len(affected),
        "message": f"تم حذف {result.deleted_count} وردية و{closings_result.deleted_count} سجل إغلاق فُتحت خطأً لرؤساء الأقسام"
    }


class ReceiveShiftCash(BaseModel):
    received_amount: Optional[float] = None  # المبلغ الفعلي المُستلم (افتراضياً النقد المعدود)
    external_expenses: float = 0.0  # مصاريف خارجية صُرفت بعد إغلاق الشفت
    external_expenses_note: Optional[str] = None
    received_by: Optional[str] = None

@router.post("/reports/cash-register-closing/{closing_id}/receive")
async def receive_shift_cash(closing_id: str, data: ReceiveShiftCash, current_user: dict = Depends(get_current_user)):
    """استلام نقد الشفت وإيداعه تلقائياً في خزينة المالك (إيداعات الفرع) بتاريخ الشفت الفعلي.
    المبلغ المُودَع = (النقد المُستلم − المصاريف الخارجية بعد الإغلاق). يُسمح بالاستلام مرة واحدة فقط.
    يقبل المعرّف سواء كان معرّف الوردية (shift_id) أو معرّف سجل الإغلاق."""
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    if current_user.get("role", "") not in ["admin", "general_manager", "super_admin", "manager", "branch_manager", "owner"]:
        raise HTTPException(status_code=403, detail="غير مصرح")

    tq = {"tenant_id": tenant_id} if tenant_id else {}
    # المعرّف القادم من الواجهة غالباً معرّف الوردية (البطاقات تُبنى من shifts)
    shift = await db.shifts.find_one({"id": closing_id, **tq}, {"_id": 0})
    closing = await db.cash_register_closings.find_one(
        {"$or": [{"id": closing_id}, {"shift_id": closing_id}], **tq}, {"_id": 0})
    source = shift or closing
    if not source:
        raise HTTPException(status_code=404, detail="سجل الشفت غير موجود")
    if (shift and shift.get("received_at")) or (closing and closing.get("received_at")):
        raise HTTPException(status_code=400, detail="تم استلام هذا الشفت مسبقاً")

    counted = _safe_num(source.get("closing_cash") if source.get("closing_cash") is not None
                        else (source.get("counted_cash") if source.get("counted_cash") is not None else source.get("actual_cash")))
    received = _safe_num(data.received_amount) if data.received_amount is not None else counted
    ext = _safe_num(data.external_expenses)
    net_deposit = round(received - ext, 2)

    now = datetime.now(timezone.utc)
    deposit_date = source.get("business_date") or (source.get("closed_at") or source.get("ended_at") or now.isoformat())[:10]
    # تحديد الفرع بقوة (لمنع "غير محدد"): الشفت ← الإغلاق ← اسم الفرع المخزّن ← فرع الكاشير (id ثم الاسم)
    branch_id = (shift or {}).get("branch_id") or (closing or {}).get("branch_id")
    branch_name = source.get("branch_name") or ""
    cashier_id = source.get("cashier_id")
    cashier_name = source.get("cashier_name")
    if not branch_id and branch_name:
        _bn = await db.branches.find_one({"name": branch_name, **tq}, {"_id": 0, "id": 1})
        branch_id = (_bn or {}).get("id")
    if not branch_id and cashier_id:
        _u = await db.users.find_one({"id": cashier_id}, {"_id": 0, "branch_id": 1})
        branch_id = (_u or {}).get("branch_id")
        if not branch_id:
            _e = await db.employees.find_one({"id": cashier_id}, {"_id": 0, "branch_id": 1})
            branch_id = (_e or {}).get("branch_id")
    if not branch_id and cashier_name:
        _u = await db.users.find_one({"full_name": cashier_name, **tq}, {"_id": 0, "branch_id": 1})
        branch_id = (_u or {}).get("branch_id")
        if not branch_id:
            _e = await db.employees.find_one({"name": cashier_name, **tq}, {"_id": 0, "branch_id": 1})
            branch_id = (_e or {}).get("branch_id")
    if branch_id and not branch_name:
        _br = await db.branches.find_one({"id": branch_id}, {"_id": 0, "name": 1})
        branch_name = (_br or {}).get("name") or ""

    # 🚫 حارس صارم: لا يُسمح بأي إيداع نقدي لشفت بدون فرع محدد (id + اسم)
    # يمنع تجميع الإيداعات تحت "غير محدد" ويحافظ على دقة محاسبة خزينة المالك.
    if not branch_id or not branch_name:
        raise HTTPException(
            status_code=400,
            detail="تعذّر تحديد الفرع الخاص بهذا الشفت، لذا لا يمكن استلام النقد أو إيداعه. الرجاء ربط الكاشير/الشفت بفرع صحيح أولاً ثم إعادة المحاولة."
        )

    receiver = data.received_by or current_user.get("full_name") or current_user.get("username")

    deposit_id = None
    if net_deposit > 0:
        deposit_id = str(uuid.uuid4())
        await db.owner_deposits.insert_one({
            "id": deposit_id,
            "tenant_id": tenant_id,
            "amount": net_deposit,
            "date": deposit_date,
            "description": f"استلام نقد شفت — {source.get('cashier_name', '')}" + (f" | مصاريف خارجية: {ext:,.0f}" if ext else ""),
            "source": "shift_cash",
            "payment_method": "cash",
            "branch_id": branch_id,
            "branch_name": branch_name,
            "external_source": None,
            "ref_closing_id": closing_id,
            "created_by": receiver,
            "created_at": now.isoformat(),
        })

    received_fields = {
        "received_at": now.isoformat(),
        "received_by": receiver,
        "received_amount": received,
        "received_external_expenses": ext,
        "received_external_expenses_note": data.external_expenses_note,
        "received_net_deposit": net_deposit,
        "received_deposit_id": deposit_id,
    }
    if shift:
        await db.shifts.update_one({"id": shift["id"]}, {"$set": received_fields})
    if closing:
        await db.cash_register_closings.update_one({"id": closing["id"]}, {"$set": received_fields})

    return {
        "closing_id": closing_id,
        "received_amount": received,
        "external_expenses": ext,
        "net_deposit": net_deposit,
        "deposit_date": deposit_date,
        "branch_name": branch_name,
        "deposit_id": deposit_id,
        "message": f"تم استلام {received:,.0f} وإيداع {net_deposit:,.0f} في خزينة فرع {branch_name} بتاريخ {deposit_date}"
    }



@router.get("/reports/notification-recipients")
async def get_notification_recipients(current_user: dict = Depends(get_current_user)):
    """يعرض من سيستقبل تقارير الإغلاق وباقي إشعارات المالك — تشخيصي لمساعدة المالك على التأكد.
    
    يُظهر لكل مستخدم: هل عنده هاتف؟ هل عنده بريد؟ هل سيستقبل واتساب/إيميل؟ ولماذا لا يستقبل.
    """
    if current_user.get("role", "") not in ["admin", "general_manager", "super_admin", "owner"]:
        raise HTTPException(status_code=403, detail="غير مصرح")
    tenant_id = get_user_tenant_id(current_user)
    _db = get_database()
    tq = {"tenant_id": tenant_id} if tenant_id else {}
    
    # كل المدراء في التينانت
    q = {**tq, "role": {"$in": ["admin", "general_manager", "owner", "manager", "branch_manager"]}}
    users = await _db.users.find(q, {"_id": 0, "id": 1, "email": 1, "role": 1, "full_name": 1, "phone": 1, "is_active": 1}).to_list(length=None)
    
    recipients = []
    for u in users:
        phone = (u.get("phone") or "").strip()
        has_valid_phone = bool(phone) and any(ch.isdigit() for ch in phone)
        has_non_digits = phone and not all(ch.isdigit() or ch in "+ -()" for ch in phone)
        
        reasons = []
        if not has_valid_phone:
            reasons.append("لا يوجد رقم هاتف — أضف رقم واتساب")
        if has_non_digits:
            reasons.append(f"الرقم يحوي حروف غير صالحة ({phone}) — يجب أن يكون أرقاماً فقط")
        if not u.get("email"):
            reasons.append("لا يوجد بريد إلكتروني")
        if u.get("is_active") is False:
            reasons.append("الحساب معطَّل")
        
        recipients.append({
            "id": u.get("id"),
            "email": u.get("email"),
            "role": u.get("role"),
            "full_name": u.get("full_name") or "-",
            "phone": phone or None,
            "will_receive_whatsapp": has_valid_phone and not has_non_digits and u.get("is_active", True),
            "will_receive_email": bool(u.get("email")) and u.get("is_active", True),
            "issues": reasons,
        })
    
    return {
        "tenant_id": tenant_id,
        "count": len(recipients),
        "recipients": recipients,
    }


@router.get("/reports/shift-receipts")
async def get_shift_receipts(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    branch_id: Optional[str] = None,
    project_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """كشف الاستلامات — يعرض كل عمليات استلام النقد من الشفتات المغلقة (قديمة وجديدة).
    
    لكل استلام يعرض:
      - التاريخ التشغيلي + وقت الاستلام
      - الفرع
      - اسم الكاشير الذي استلم منه
      - اسم المُستلم (الذي أخذ النقد)
      - المبلغ المستلم من الإغلاق (قبل المصاريف الخارجية)
      - المصاريف الخارجية (المدفوعة قبل الإيداع)
      - سبب/ملاحظة المصاريف الخارجية
      - صافي المُودَع في خزينة المالك
    
    يُجمع الإجماليات في النهاية للفترة المحددة.
    """
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    if current_user.get("role", "") not in ["admin", "general_manager", "super_admin", "manager", "branch_manager", "owner"]:
        raise HTTPException(status_code=403, detail="غير مصرح")
    
    from routes.shared import apply_project_scope
    tq = await apply_project_scope(current_user, {"tenant_id": tenant_id} if tenant_id else {}, project_id)
    
    # جمع البيانات من مصدرين: shifts + cash_register_closings (كلاهما قد يحوي received_at)
    query = {**tq, "received_at": {"$exists": True, "$ne": None}}
    if branch_id:
        query["branch_id"] = branch_id
    if date_from:
        query.setdefault("business_date", {})["$gte"] = date_from
    if date_to:
        query.setdefault("business_date", {})["$lte"] = date_to
    
    # نجمع من shifts
    shifts_docs = await db.shifts.find(query, {"_id": 0}).sort("received_at", -1).to_list(length=None)
    # نجمع من cash_register_closings (لتغطية الشفتات القديمة قبل توحيد الحقول)
    closings_docs = await db.cash_register_closings.find(query, {"_id": 0}).sort("received_at", -1).to_list(length=None)
    
    # دمج بلا تكرار (المفتاح shift_id أو id)
    seen = set()
    rows = []
    for src in ("shift", "closing"):
        docs = shifts_docs if src == "shift" else closings_docs
        for d in docs:
            key = d.get("id") or d.get("shift_id")
            if not key or key in seen:
                continue
            seen.add(key)
            rows.append({
                "shift_id": d.get("id") or d.get("shift_id"),
                "business_date": d.get("business_date") or (d.get("closed_at") or "")[:10],
                "branch_id": d.get("branch_id"),
                "branch_name": d.get("branch_name") or "-",
                "cashier_id": d.get("cashier_id"),
                "cashier_name": d.get("cashier_name") or "-",
                "received_at": d.get("received_at"),
                "received_by": d.get("received_by") or "-",
                "received_amount": _safe_num(d.get("received_amount")),
                "external_expenses": _safe_num(d.get("received_external_expenses")),
                "external_expenses_note": d.get("received_external_expenses_note") or "",
                "net_deposit": _safe_num(d.get("received_net_deposit")),
                "closing_cash": _safe_num(d.get("closing_cash") or d.get("actual_cash") or d.get("counted_cash")),
                "total_sales": _safe_num(d.get("total_sales")),
                "source": src,
            })
    
    # ترتيب بالتاريخ الأحدث أولاً
    rows.sort(key=lambda r: r.get("received_at") or "", reverse=True)
    
    # حساب الإجماليات
    totals = {
        "count": len(rows),
        "received_total": round(sum(r["received_amount"] for r in rows), 2),
        "external_expenses_total": round(sum(r["external_expenses"] for r in rows), 2),
        "net_deposit_total": round(sum(r["net_deposit"] for r in rows), 2),
    }
    
    # تجميع حسب الفرع
    per_branch = {}
    for r in rows:
        b = r.get("branch_name") or "-"
        if b not in per_branch:
            per_branch[b] = {"branch_name": b, "count": 0, "received": 0.0, "external": 0.0, "net": 0.0}
        per_branch[b]["count"] += 1
        per_branch[b]["received"] += r["received_amount"]
        per_branch[b]["external"] += r["external_expenses"]
        per_branch[b]["net"] += r["net_deposit"]
    for v in per_branch.values():
        v["received"] = round(v["received"], 2)
        v["external"] = round(v["external"], 2)
        v["net"] = round(v["net"], 2)
    
    return {
        "rows": rows,
        "totals": totals,
        "per_branch": list(per_branch.values()),
        "filters": {"date_from": date_from, "date_to": date_to, "branch_id": branch_id},
    }


@router.post("/shifts/{shift_id}/close")
async def close_shift(shift_id: str, close_data: ShiftClose, current_user: dict = Depends(get_current_user)):
    """إغلاق الوردية"""
    db = get_database()
    shift = await db.shifts.find_one({"id": shift_id}, {"_id": 0})
    if not shift:
        raise HTTPException(status_code=404, detail="الشفت غير موجود")
    if shift.get("status") == "closed":
        raise HTTPException(status_code=400, detail="الشفت مغلق بالفعل")
    
    # 🚫 منع الإغلاق إذا بقي نقد كابتن غير مُسلَّم
    await _ensure_captains_settled(db, shift_id, shift.get("tenant_id") or get_user_tenant_id(current_user))
    
    shift_start = shift.get("started_at") or shift.get("opened_at") or ""
    shift_cashier = shift.get("cashier_id") or ""
    shift_branch = shift.get("branch_id") or ""
    shift_tenant = shift.get("tenant_id") or get_user_tenant_id(current_user)
    shift_end_time = datetime.now(timezone.utc).isoformat()  # حد علوي = الآن
    
    # === جلب الطلبات: المصدر الموثوق هو shift_id (كل طلب يُحسب في وردية واحدة فقط) ===
    # هذا يضمن أن إجمالي الإغلاق = المبيعات الحقيقية، ويمنع ازدواج الحساب عند تداخل الورديات.
    # توافق خلفي: الطلبات القديمة بلا shift_id تُحسب بالفترة الزمنية + الكاشير كما السابق.
    orders_query = {
        "status": {"$nin": [OrderStatus.CANCELLED, "canceled", "deleted"]},
        "$or": [
            {"shift_id": shift_id},
            {
                "shift_id": {"$in": [None, ""]},
                "cashier_id": shift_cashier,
                "created_at": {"$gte": shift_start, "$lte": shift_end_time},
            },
        ],
    }
    if shift_tenant:
        orders_query["tenant_id"] = shift_tenant
    if shift_branch:
        orders_query["branch_id"] = shift_branch  # منع خلط فروع
    
    all_orders_raw = await db.orders.find(orders_query).to_list(length=None)
    
    # فصل المرتجعات (لا تُحسب في المبيعات لكن نقدها يُخصم من expected_cash)
    orders = []
    refunded_orders = []
    for o in all_orders_raw:
        if o.get("status") == "refunded":
            refunded_orders.append(o)
        else:
            orders.append(o)
    
    total_sales = sum(_safe_num(o.get("total")) for o in orders)
    
    # حساب التكلفة بشكل دقيق: من items إذا total_cost ناقص أو null
    def _calc_order_cost(o):
        tc = o.get("total_cost")
        if tc is not None and _safe_num(tc) > 0:
            return _safe_num(tc)
        # احسب من items: cost × quantity
        items = o.get("items", []) or []
        return sum(_safe_num(it.get("cost", it.get("product_cost", 0))) * _safe_num(it.get("quantity", 1)) for it in items)
    
    total_cost = sum(_calc_order_cost(o) for o in orders)
    gross_profit = total_sales - total_cost
    cash_sales = sum(_safe_num(o.get("total")) for o in orders if o.get("payment_method") == PaymentMethod.CASH)
    card_sales = sum(_safe_num(o.get("total")) for o in orders if o.get("payment_method") == PaymentMethod.CARD)
    credit_sales = sum(_safe_num(o.get("total")) for o in orders if o.get("payment_method") == PaymentMethod.CREDIT and not o.get("delivery_app") and not o.get("is_delivery_company"))
    
    # المرتجعات النقدية - تُخصم من expected_cash
    cash_refunds = sum(_safe_num(o.get("total")) for o in refunded_orders if o.get("payment_method") == PaymentMethod.CASH)
    
    delivery_app_sales = {}
    for o in orders:
        if o.get("delivery_app") or o.get("delivery_app_name"):
            app_name = o.get("delivery_app_name") or o.get("delivery_app", "توصيل")
            if app_name not in delivery_app_sales:
                delivery_app_sales[app_name] = 0
            delivery_app_sales[app_name] += _safe_num(o.get("total"))
    
    # === جلب المصروفات بفلاتر دقيقة ===
    expenses_query = {
        "branch_id": shift_branch,
        "category": {"$ne": "refund"},
        "created_at": {"$gte": shift_start, "$lte": shift_end_time}
    }
    if shift_tenant:
        expenses_query["tenant_id"] = shift_tenant
    # إضافة فلتر الكاشير إذا كان مسجلاً (يمنع double-count بين كاشيرين بنفس الفرع)
    expenses_query["$or"] = [
        {"cashier_id": shift_cashier},
        {"created_by": shift_cashier},
        {"cashier_id": {"$exists": False}, "created_by": {"$exists": False}}  # المصاريف القديمة بدون cashier
    ]
    
    expenses = await db.expenses.find(expenses_query, {"_id": 0}).to_list(length=None)
    total_expenses = sum(_safe_num(e.get("amount")) for e in expenses)
    
    # === جلب استخدامات الكوبونات في هذه الوردية ===
    coupon_usage_query = {
        "used_at": {"$gte": shift_start, "$lte": shift_end_time},
        "cashier_id": shift_cashier,
    }
    if shift_tenant:
        coupon_usage_query["tenant_id"] = shift_tenant
    if shift_branch:
        coupon_usage_query["branch_id"] = shift_branch
    
    coupon_usages = await db.coupon_usage.find(coupon_usage_query, {"_id": 0}).to_list(length=None)
    # تجميع حسب الكوبون
    coupons_summary_map = {}
    for cu in coupon_usages:
        cid = cu.get("coupon_id") or "_unknown"
        if cid not in coupons_summary_map:
            coupons_summary_map[cid] = {
                "coupon_id": cid,
                "coupon_name": cu.get("coupon_name", ""),
                "coupon_code": cu.get("coupon_code", ""),
                "used_count": 0,
                "total_discount": 0.0,
                "cashier_name": cu.get("cashier_name", ""),
                "customers": [],
            }
        coupons_summary_map[cid]["used_count"] += 1
        coupons_summary_map[cid]["total_discount"] += _safe_num(cu.get("discount_amount", 0))
        cust = cu.get("customer_name") or ""
        if cust and cust not in coupons_summary_map[cid]["customers"]:
            coupons_summary_map[cid]["customers"].append(cust)
    coupons_summary = list(coupons_summary_map.values())
    total_coupon_discount = sum(c["total_discount"] for c in coupons_summary)
    
    net_profit = gross_profit - total_expenses
    opening_cash = _safe_num(shift.get("opening_cash", shift.get("opening_balance", 0)))
    # ✅ خصم المرتجعات النقدية من expected_cash
    expected_cash = opening_cash + cash_sales - total_expenses - cash_refunds
    cash_difference = close_data.closing_cash - expected_cash
    
    update_data = {
        "closing_cash": close_data.closing_cash,
        "expected_cash": expected_cash,
        "cash_difference": cash_difference,
        "cash_refunds": cash_refunds,
        "total_sales": total_sales,
        "total_cost": total_cost,
        "gross_profit": gross_profit,
        "total_orders": len(orders),
        "cash_sales": cash_sales,
        "card_sales": card_sales,
        "credit_sales": credit_sales,
        "delivery_app_sales": delivery_app_sales,
        "total_expenses": total_expenses,
        "coupons_summary": coupons_summary,
        "total_coupon_discount": total_coupon_discount,
        "net_profit": net_profit,
        "ended_at": shift_end_time,
        "status": "closed",
        "notes": close_data.notes
    }
    
    await db.shifts.update_one({"id": shift_id}, {"$set": update_data})
    updated_shift = await db.shifts.find_one({"id": shift_id}, {"_id": 0})
    
    # حفظ سجل الإغلاق في cash_register_closings للتقارير
    closing_record = {
        "id": str(uuid.uuid4()),
        "tenant_id": shift.get("tenant_id"),
        "branch_id": shift.get("branch_id"),
        "branch_name": shift.get("branch_name", ""),
        "cashier_id": shift.get("cashier_id"),
        "cashier_name": shift.get("cashier_name", ""),
        "shift_id": shift_id,
        "shift_start": shift.get("started_at"),
        "business_date": shift.get("business_date") or iraq_date_from_utc(shift.get("started_at") or ""),
        "shift_end": datetime.now(timezone.utc).isoformat(),
        "closed_at": datetime.now(timezone.utc).isoformat(),
        "total_sales": total_sales,
        "cash_sales": cash_sales,
        "card_sales": card_sales,
        "credit_sales": credit_sales,
        "delivery_sales": sum(delivery_app_sales.values()) if delivery_app_sales else 0,
        "dine_in_sales": sum(o.get("total", 0) for o in orders if o.get("order_type") == "dine_in"),
        "takeaway_sales": sum(o.get("total", 0) for o in orders if o.get("order_type") == "takeaway"),
        "total_expenses": total_expenses,
        "expected_cash": expected_cash,
        "actual_cash": close_data.closing_cash,
        "closing_cash": close_data.closing_cash,
        "counted_cash": close_data.closing_cash,
        "difference": cash_difference,
        "difference_type": "surplus" if cash_difference > 0 else "shortage" if cash_difference < 0 else "exact",
        "notes": close_data.notes or "",
        "orders_count": len(orders),
        "coupons_summary": coupons_summary,
        "total_coupon_discount": total_coupon_discount,
    }
    await db.cash_register_closings.insert_one(closing_record)
    del closing_record["_id"]
    # 🚨 تنبيه فرق الصندوق لمدير المشروع (المؤسسة فقط)
    try:
        import asyncio as _aio_cd
        from routes.project_daily_summary import send_cash_diff_alert
        _aio_cd.create_task(send_cash_diff_alert(dict(closing_record)))
    except Exception as _cde:
        logger.warning(f"cash diff alert schedule failed: {_cde}")
    
    # 🛡 فحص سلامة تلقائي فوري لهذا الشفت بعد الإغلاق مباشرة (بلا أي تدخل يدوي)
    try:
        import asyncio as _aio
        _sid_check = shift_id
        _tid_check = shift_tenant
        _closing_record_for_report = dict(closing_record)
        _shift_for_report = dict(shift)
        _shift_for_report.update({
            "business_date": closing_record.get("business_date"),
            "branch_name": closing_record.get("branch_name"),
        })
        async def _post_close_integrity():
            try:
                fresh = await db.shifts.find_one({"id": _sid_check}, {"_id": 0})
                if fresh:
                    rows, mc = await _integrity_rows_for_shifts(db, [fresh])
                    if mc:
                        await _notify_integrity_mismatches(db, _tid_check, rows)
            except Exception as _e:
                logger.warning(f"post-close integrity failed: {_e}")
        _aio.create_task(_post_close_integrity())
        # 📊 تقرير إغلاق الوردية (المبيعات/النقد/الفرق) — قابل للتشغيل/الإيقاف من SuperAdmin
        _aio.create_task(_send_shift_close_report(db, _shift_for_report, _closing_record_for_report, _tid_check))
    except Exception:
        pass
    
    return updated_shift

async def _dedupe_closed_cashier_shifts(db, shifts):
    """يدمج الورديات المغلقة المكررة لنفس الكاشير/اليوم (باغ فتح شفتين متزامنين) مرتكزاً على مبيعات الطلبات الفعلية.
    منطقة محاسبية حساسة: يُبقي الصف المطابق للمبيعات الحقيقية ويستبعد المضخّم، ولا يدمج الورديات المتتابعة المشروعة
    (التي يساوي مجموعها المبيعات الحقيقية). لا يحذف من القاعدة — يصفّي الاستجابة فقط. النشطة تبقى كما هي.
    مطبَّق على استجابة /api (غير مخزَّنة في الـ Service Worker) فيعمل فوراً حتى مع واجهة قديمة في الكاش."""
    def _num(v):
        try:
            return float(v)
        except Exception:
            return 0.0
    def _day(s):
        bd = s.get("business_date")
        if bd:
            return str(bd)[:10]
        st = s.get("started_at") or s.get("opened_at") or ""
        return str(st)[:10]
    def _norm(n):
        return (n or "").strip().lower()

    STATUS_EXCLUDE = ["cancelled", "canceled", "refunded", "deleted", "void", "voided"]
    # نعالج كل الورديات (مفتوحة/مغلقة) كمرشحين للتكرار — الكاشير الواحد لا يملك ورديتين متزامنتين لنفس اليوم
    candidates = list(shifts or [])
    if len(candidates) < 2:
        return shifts

    groups = {}
    for s in candidates:
        key = (s.get("branch_id") or "", _norm(s.get("cashier_name")) or (s.get("cashier_id") or ""), _day(s))
        groups.setdefault(key, []).append(s)

    dup_groups = {k: g for k, g in groups.items() if len(g) >= 2}
    if not dup_groups:
        return shifts

    cashiers_per_bd = {}
    for (branch, cashier, day) in groups.keys():
        cashiers_per_bd[(branch, day)] = cashiers_per_bd.get((branch, day), 0) + 1

    branch_day_truth = {}
    cashier_day_truth = {}
    bd_pairs = {(k[0], k[2]) for k in dup_groups.keys()}
    for (branch, day) in bd_pairs:
        oq = {
            "branch_id": branch,
            "status": {"$nin": STATUS_EXCLUDE},
            "$or": [
                {"business_date": day},
                {"business_date": {"$in": [None, ""]}, "created_at": {"$regex": f"^{day}"}},
                {"business_date": {"$exists": False}, "created_at": {"$regex": f"^{day}"}},
            ],
        }
        total = 0.0
        per_cashier = {}
        async for o in db.orders.find(oq, {"_id": 0, "total": 1, "cashier_name": 1, "created_by_name": 1}):
            t = _num(o.get("total"))
            total += t
            for nm in {_norm(o.get("cashier_name")), _norm(o.get("created_by_name"))}:
                if nm:
                    per_cashier[nm] = per_cashier.get(nm, 0.0) + t
        branch_day_truth[(branch, day)] = total
        for nm, v in per_cashier.items():
            cashier_day_truth[(branch, nm, day)] = v

    kept_closed = []
    for key, group in groups.items():
        if len(group) < 2:
            kept_closed.extend(group)
            continue
        branch, cashier, day = key
        truth = None
        if cashiers_per_bd.get((branch, day), 0) == 1:
            truth = branch_day_truth.get((branch, day))
        if truth is None:
            truth = cashier_day_truth.get((branch, cashier, day))
        if truth is None:
            truth = branch_day_truth.get((branch, day))
        if not truth:  # لا مرجع موثوق (None أو 0) → أبقِ الكل (آمن، لا نخاطر بحذف مبيعات)
            kept_closed.extend(group)
            continue
        sum_sales = sum(_num(s.get("total_sales")) for s in group)
        tol = max(1.0, abs(truth) * 0.01)
        if abs(sum_sales - truth) <= tol:
            kept_closed.extend(group)  # ورديات منفصلة مشروعة (مجموعها = المبيعات الحقيقية)
            continue
        best = min(group, key=lambda s: abs(_num(s.get("total_sales")) - truth))
        kept_closed.append(best)

    result = kept_closed
    result.sort(key=lambda s: str(s.get("started_at") or s.get("opened_at") or ""), reverse=True)
    return result



@router.get("/shifts", response_model=List[ShiftResponse])
async def get_shifts(
    branch_id: Optional[str] = None,
    date: Optional[str] = None,
    status: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    cashiers_only: bool = False,
    project_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """جلب قائمة الورديات - يدعم الفلترة بالـ business_date (اليوم التشغيلي).
    cashiers_only=True يستبعد ورديات رؤساء الأقسام (مخزن/تصنيع/مطبخ/مشتريات) — تظهر ورديات الكاشير حصراً."""
    db = get_database()
    from routes.shared import apply_project_scope
    query = await apply_project_scope(current_user, build_tenant_query(current_user), project_id)
    if branch_id:
        query["branch_id"] = branch_id
    if status:
        query["status"] = status
    
    # فلترة بتاريخ محدد (business_date أولاً، fallback لـ started_at للسجلات القديمة)
    if date:
        query["$or"] = [
            {"business_date": date},
            {"business_date": {"$exists": False}, "started_at": {"$regex": f"^{date}"}}
        ]
    elif date_from or date_to:
        biz_range = {}
        if date_from:
            biz_range["$gte"] = date_from
        if date_to:
            biz_range["$lte"] = date_to
        # للسجلات القديمة: استخدم started_at كنطاق
        started_range = {}
        if date_from:
            started_range["$gte"] = date_from
        if date_to:
            started_range["$lte"] = date_to + "T23:59:59"
        query["$or"] = [
            {"business_date": biz_range.copy()},
            {"business_date": {"$exists": False}, "started_at": started_range.copy()}
        ]
    
    shifts = await db.shifts.find(query, {"_id": 0}).sort("started_at", -1).to_list(length=None)

    # ⭐ استبعاد ورديات رؤساء الأقسام (مخزن/تصنيع/مطبخ/مشتريات) — تظهر ورديات الكاشير حصراً.
    # نحدّد الدور من المستخدم الحالي (مصدر موثوق) ثم من حقل role المخزّن على الوردية كاحتياط.
    if cashiers_only and shifts:
        cashier_ids = list({s.get("cashier_id") for s in shifts if s.get("cashier_id")})
        role_by_id = {}
        if cashier_ids:
            users = await db.users.find(
                {"id": {"$in": cashier_ids}}, {"_id": 0, "id": 1, "role": 1}
            ).to_list(length=None)
            role_by_id = {u["id"]: (u.get("role") or "").strip().lower() for u in users}

        def _is_non_cashier(s):
            r = role_by_id.get(s.get("cashier_id"))
            if r is None:
                r = (s.get("role") or "").strip().lower()
            return r in NON_CASHIER_SHIFT_ROLES

        shifts = [s for s in shifts if not _is_non_cashier(s)]

        # ⭐ دمج الورديات المغلقة المكررة تلقائياً على الخادم (يظهر فوراً حتى مع كاش واجهة قديم)
        try:
            shifts = await _dedupe_closed_cashier_shifts(db, shifts)
        except Exception as _e:
            logger.warning(f"[shifts dedupe] skipped due to error: {_e}")
    
    # معالجة القيم الفارغة والحقول القديمة
    for shift in shifts:
        if shift.get("cashier_name") is None:
            shift["cashier_name"] = ""
        # دعم الشفتات القديمة: opening_balance → opening_cash, opened_at → started_at
        if "opening_cash" not in shift and "opening_balance" in shift:
            shift["opening_cash"] = shift.get("opening_balance", 0)
        if "started_at" not in shift and "opened_at" in shift:
            shift["started_at"] = shift.get("opened_at")
    
    return shifts

# ==================== CASH REGISTER ====================
async def _resolve_open_shift_for_close(db, shift_query, tenant_id, prefer_not_user_id=None):
    """يختار الوردية المفتوحة للإغلاق/الملخص **دون أي دمج** (كل وردية مستقلة تماماً).

    عند وجود أكثر من وردية مفتوحة مطابِقة نُفضّل وردية الكاشير الحقيقي على
    وردية المدير/المالك نفسه (prefer_not_user_id) ثم الأقدم بدءاً،
    ولا نجمع أي ورديات أخرى معها — التزاماً بمتطلّب المستخدم: لا دمج إطلاقاً.

    يُعيد: (shift, [shift_id], started_at)."""
    opens = await db.shifts.find(shift_query, {"_id": 0}).to_list(length=None)
    if not opens:
        return None, [], None

    def _st(s):
        return s.get("started_at") or s.get("opened_at") or ""

    def _key(s):
        # وردية المدير الطالب نفسه تأتي أخيراً — الأولوية لوردية الكاشير النشط
        is_own = 1 if (prefer_not_user_id and s.get("cashier_id") == prefer_not_user_id) else 0
        return (is_own, str(_st(s)))

    opens.sort(key=_key)
    anchor = opens[0]
    return anchor, [anchor["id"]] if anchor.get("id") else [], _st(anchor)



@router.get("/cash-register/summary")
async def get_cash_register_summary(
    branch_id: Optional[str] = None,
    shift_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """جلب ملخص الصندوق الحالي للكاشير - قبل إغلاقه.
    
    🛡 حماية صارمة: shift_id إلزامي دائماً لتفادي خلط بيانات ورديتين مفتوحتين في نفس الفرع
    (مشكلة إغلاق وردية أحمد التي أظهرت 79 ألف بدل 802,750 — Iter 287).
    """
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    
    # 🛡 حماية 1: shift_id إلزامي — لن نُخمّن الوردية أبداً
    if not shift_id:
        raise HTTPException(
            status_code=400,
            detail="shift_id إلزامي — يجب تمرير معرّف الوردية النشطة صراحة لتفادي خلط ورديات متزامنة"
        )
    
    # استخدام branch_id المرسل من الواجهة أو الافتراضي للمستخدم
    target_branch_id = branch_id or current_user.get("branch_id")
    
    # للمدراء: السماح بإغلاق أي وردية مفتوحة للفرع المحدد
    # للكاشير: البحث عن ورديته فقط
    user_role = current_user.get("role", "")
    is_manager = user_role in ["admin", "general_manager", "super_admin", "manager", "branch_manager"]
    
    shift_query = {"status": "open", "id": shift_id}
    if tenant_id:
        shift_query["tenant_id"] = tenant_id
    
    # 🛡 حماية 2: الكاشير لا يستطيع رؤية ملخص وردية غيره
    if not is_manager:
        shift_query["cashier_id"] = current_user["id"]
    
    shift, consolidated_ids, earliest_start = await _resolve_open_shift_for_close(
        db, shift_query, tenant_id,
        prefer_not_user_id=current_user["id"] if is_manager else None)
    
    # إذا لم توجد وردية مفتوحة
    if not shift:
        # 🛡 حماية أمنية: لا نُنشئ وردية جديدة عند تمرير shift_id — يجب أن تكون الوردية موجودة فعلاً.
        # (كان هناك fallback ينشئ وردية جديدة للكاشير إذا لم يجد الـshift_id → مما يخفي محاولات الوصول لورديات الآخرين)
        raise HTTPException(
            status_code=404,
            detail=f"الوردية المطلوبة (shift_id={shift_id}) غير موجودة أو مُغلَقة أو ليست تحت صلاحيتك"
        )
    
    branch = await db.branches.find_one({"id": shift.get("branch_id", "")}, {"_id": 0, "name": 1})
    
    shift_id = shift["id"]
    if not consolidated_ids:
        consolidated_ids = [shift_id]
    shift_start = earliest_start or shift.get("started_at") or shift.get("opened_at") or datetime.now(timezone.utc).isoformat()
    shift_cashier_id = shift.get("cashier_id") or current_user.get("id")
    
    # جلب جميع طلبات الوردية - بالـ shift_id + الطلبات بدون shift_id في نفس الفترة والفرع
    # هذا يضمن احتساب طلبات تطبيق الزبائن والطلبات غير المرتبطة بوردية
    base_status_filter = {"$nin": [OrderStatus.CANCELLED, "refunded"]}
    
    # 1. طلبات مرتبطة بأي من ورديات الكاشير المفتوحة (دمج الفتح المزدوج)
    shift_order_query = {"shift_id": {"$in": consolidated_ids}, "status": base_status_filter}
    if tenant_id:
        shift_order_query["tenant_id"] = tenant_id
    
    shift_orders = await db.orders.find(shift_order_query).to_list(length=None)
    
    # 2. طلبات في نفس الفرع خلال فترة الوردية بدون shift_id (طلبات تطبيق الزبائن وغيرها)
    unlinked_query = {
        "created_at": {"$gte": shift_start},
        "status": base_status_filter,
        "$or": [{"shift_id": {"$exists": False}}, {"shift_id": None}, {"shift_id": ""}]
    }
    if tenant_id:
        unlinked_query["tenant_id"] = tenant_id
    if shift.get("branch_id"):
        unlinked_query["branch_id"] = shift["branch_id"]
    
    unlinked_orders = await db.orders.find(unlinked_query).to_list(length=None)
    
    # 3. دمج الطلبات مع إزالة التكرار
    seen_ids = set(o.get("id") for o in shift_orders if o.get("id"))
    for o in unlinked_orders:
        if o.get("id") and o["id"] not in seen_ids:
            shift_orders.append(o)
            seen_ids.add(o["id"])
    
    orders = shift_orders
    
    # fallback: إذا لم تُوجد أي طلبات، نبحث بـ cashier_id + وقت الوردية
    if not orders:
        fallback_query = {
            "cashier_id": shift_cashier_id,
            "created_at": {"$gte": shift_start},
            "status": base_status_filter
        }
        if tenant_id:
            fallback_query["tenant_id"] = tenant_id
        orders = await db.orders.find(fallback_query).to_list(length=None)
    
    # الطلبات الملغاة لهذه الوردية (نفس المنطق: shift_id + بدون shift_id)
    cancelled_shift = {"shift_id": {"$in": consolidated_ids}, "status": OrderStatus.CANCELLED}
    if tenant_id:
        cancelled_shift["tenant_id"] = tenant_id
    cancelled_orders = await db.orders.find(cancelled_shift).to_list(length=None)
    
    cancelled_unlinked_query = {
        "created_at": {"$gte": shift_start},
        "status": OrderStatus.CANCELLED,
        "$or": [{"shift_id": {"$exists": False}}, {"shift_id": None}, {"shift_id": ""}]
    }
    if tenant_id:
        cancelled_unlinked_query["tenant_id"] = tenant_id
    if shift.get("branch_id"):
        cancelled_unlinked_query["branch_id"] = shift["branch_id"]
    cancelled_unlinked = await db.orders.find(cancelled_unlinked_query).to_list(length=None)
    
    seen_cancelled = set(o.get("id") for o in cancelled_orders if o.get("id"))
    for o in cancelled_unlinked:
        if o.get("id") and o["id"] not in seen_cancelled:
            cancelled_orders.append(o)
            seen_cancelled.add(o["id"])
    
    # جلب المرتجعات بشكل منفصل
    refunded_shift_q = {"shift_id": {"$in": consolidated_ids}, "status": "refunded"}
    if tenant_id:
        refunded_shift_q["tenant_id"] = tenant_id
    refunded_orders_list = await db.orders.find(refunded_shift_q).to_list(length=None)
    
    refunded_unlinked_q = {
        "created_at": {"$gte": shift_start},
        "status": "refunded",
        "$or": [{"shift_id": {"$exists": False}}, {"shift_id": None}, {"shift_id": ""}]
    }
    if tenant_id:
        refunded_unlinked_q["tenant_id"] = tenant_id
    if shift.get("branch_id"):
        refunded_unlinked_q["branch_id"] = shift["branch_id"]
    refunded_unlinked_list = await db.orders.find(refunded_unlinked_q).to_list(length=None)
    
    seen_refunded = set(o.get("id") for o in refunded_orders_list if o.get("id"))
    for o in refunded_unlinked_list:
        if o.get("id") and o["id"] not in seen_refunded:
            refunded_orders_list.append(o)
            seen_refunded.add(o["id"])
    
    total_refunds_amount = sum(_safe_num(o.get("total")) for o in refunded_orders_list)
    refund_count_val = len(refunded_orders_list)
    
    total_sales = sum(_safe_num(o.get("total")) for o in orders)
    total_cost = sum(_safe_num(o.get("total_cost")) for o in orders)
    gross_profit = total_sales - total_cost
    cash_sales = sum(_safe_num(o.get("total")) for o in orders if o.get("payment_method") == PaymentMethod.CASH)
    card_sales = sum(_safe_num(o.get("total")) for o in orders if o.get("payment_method") == PaymentMethod.CARD)
    credit_sales = sum(_safe_num(o.get("total")) for o in orders if o.get("payment_method") == PaymentMethod.CREDIT and not o.get("delivery_app") and not o.get("is_delivery_company"))
    
    delivery_app_sales = {}
    for o in orders:
        if o.get("delivery_app") or o.get("delivery_app_name"):
            app_name = o.get("delivery_app_name") or o.get("delivery_app", "توصيل")
            if app_name not in delivery_app_sales:
                delivery_app_sales[app_name] = 0
            delivery_app_sales[app_name] += _safe_num(o.get("total"))
    
    driver_sales = sum(_safe_num(o.get("total")) for o in orders if o.get("order_type") == OrderType.DELIVERY and o.get("driver_id"))
    discounts_total = sum(_safe_num(o.get("discount")) for o in orders)
    
    cancelled_by = {}
    cancelled_amount = 0
    for o in cancelled_orders:
        cancelled_amount += _safe_num(o.get("total"))
        cancelled_by_id = o.get("cancelled_by", o.get("cashier_id"))
        if cancelled_by_id and cancelled_by_id not in cancelled_by:
            user = await db.users.find_one({"id": cancelled_by_id}, {"_id": 0, "full_name": 1})
            cancelled_by[cancelled_by_id] = {
                "user_id": cancelled_by_id,
                "user_name": user.get("full_name", "غير معروف") if user else "غير معروف",
                "count": 0,
                "total": 0
            }
        if cancelled_by_id and cancelled_by_id in cancelled_by:
            cancelled_by[cancelled_by_id]["count"] += 1
            cancelled_by[cancelled_by_id]["total"] += _safe_num(o.get("total"))
    
    # جلب المصروفات الخاصة بهذه الوردية فقط (قاعدة معتمدة: shift_id أو منشئ+يوم+فرع)
    expense_query = shift_expense_query(shift, tenant_id)
    
    expenses = await db.expenses.find(expense_query).to_list(length=None)
    total_expenses = sum(_safe_num(e.get("amount")) for e in expenses)
    
    opening_cash = _safe_num(shift.get("opening_cash", shift.get("opening_balance", 0)))
    net_profit = gross_profit - total_expenses
    expected_cash = opening_cash + cash_sales - total_expenses
    non_cash_amount = card_sales + credit_sales
    
    return {
        "shift_id": shift["id"],
        "branch_id": shift.get("branch_id", ""),
        "branch_name": branch["name"] if branch else "",
        "cashier_id": shift_cashier_id,
        "cashier_name": shift.get("cashier_name") or current_user.get("full_name", current_user.get("username", "")),
        "started_at": shift.get("started_at", shift.get("opened_at", "")),
        "opening_cash": opening_cash,
        "total_sales": total_sales,
        "total_cost": total_cost,
        "gross_profit": gross_profit,
        "total_orders": len(orders),
        "cash_sales": cash_sales,
        "card_sales": card_sales,
        "credit_sales": credit_sales,
        "non_cash_amount": non_cash_amount,
        "delivery_app_sales": delivery_app_sales,
        "driver_sales": driver_sales,
        "discounts_total": discounts_total,
        "cancelled_orders": len(cancelled_orders),
        "cancelled_amount": cancelled_amount,
        "cancelled_by": list(cancelled_by.values()),
        "total_expenses": total_expenses,
        "net_profit": net_profit,
        "expected_cash": expected_cash,
        "total_refunds": total_refunds_amount,
        "refund_count": refund_count_val,
        "merged_shifts_count": max(0, len(consolidated_ids) - 1)
    }

@router.post("/cash-register/close")
async def close_cash_register(close_data: CashRegisterClose, current_user: dict = Depends(get_current_user)):
    """إغلاق الصندوق مع جرد فئات النقود.
    
    🛡 حماية صارمة: shift_id إلزامي دائماً — لن نُغلق أي وردية عمياء.
    مشكلة أحمد (Iter 287): كان النظام يغلق أقدم وردية مفتوحة، ما تسبب في مزج بيانات الكاشيرين.
    """
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    
    # 🛡 حماية 1: shift_id إلزامي — لن نُخمّن الوردية أبداً
    if not close_data.shift_id:
        raise HTTPException(
            status_code=400,
            detail="shift_id إلزامي — يجب تمرير معرّف الوردية المراد إغلاقها صراحة (حماية ضد إغلاق وردية خطأ)"
        )
    
    # استخدام branch_id المرسل أو الافتراضي للمستخدم
    target_branch_id = close_data.branch_id or current_user.get("branch_id")
    
    # للمدراء: السماح بإغلاق أي وردية مفتوحة للفرع المحدد
    # للكاشير: البحث عن ورديته فقط
    user_role = current_user.get("role", "")
    is_manager = user_role in ["admin", "general_manager", "super_admin", "manager", "branch_manager"]
    
    shift_query = {"status": "open", "id": close_data.shift_id}
    if tenant_id:
        shift_query["tenant_id"] = tenant_id
    
    # 🛡 حماية 2: الكاشير لا يستطيع إغلاق وردية غيره — حتى لو استطاع تخمين معرّفها
    if not is_manager:
        shift_query["cashier_id"] = current_user["id"]
    
    shift, consolidated_ids, earliest_start = await _resolve_open_shift_for_close(
        db, shift_query, tenant_id,
        prefer_not_user_id=current_user["id"] if is_manager else None)
    
    if not shift:
        raise HTTPException(
            status_code=404,
            detail=f"الوردية المطلوبة (shift_id={close_data.shift_id}) غير موجودة أو مُغلَقة أو ليست لك"
        )
    
    shift_id = shift["id"]
    if not consolidated_ids:
        consolidated_ids = [shift_id]
    shift_start = earliest_start or shift.get("started_at") or shift.get("opened_at") or datetime.now(timezone.utc).isoformat()
    shift_cashier_id = shift.get("cashier_id") or current_user.get("id")
    branch = await db.branches.find_one({"id": shift.get("branch_id", "")}, {"_id": 0, "name": 1})

    # 🚫 منع الإغلاق إذا بقي نقد كابتن غير مُسلَّم
    await _ensure_captains_settled(db, shift_id, tenant_id)
    
    # ====== فحص الجرد اليومي للفرع (لا يُسمح بالإغلاق قبل تسجيل الجرد إن كان هناك مخزون) ======
    # المالك/المدير يمكنه التجاوز عبر علم force_close_without_count
    bypass_count = bool(getattr(close_data, "force_close_without_count", False)) and is_manager
    if not bypass_count and target_branch_id:
        from datetime import datetime as _dt, timezone as _tz, timedelta as _td
        # ⭐ اليوم التشغيلي = business_date للوردية المفتوحة (يطابق الشفت الليلي حتى بعد منتصف الليل)
        biz_date = shift.get("business_date") or await resolve_business_date(tenant_id, target_branch_id)
        # هل في الفرع مخزون منتجات؟
        inv_q = {"branch_id": target_branch_id, "quantity": {"$gt": 0}}
        if tenant_id:
            inv_q["$or"] = [
                {"tenant_id": tenant_id},
                {"tenant_id": {"$exists": False}},
                {"tenant_id": None},
            ]
        has_inv = await db.branch_inventory.count_documents(inv_q, limit=1) > 0
        had_received = False
        if not has_inv:
            # نافذة ±يوم حول اليوم التشغيلي ثم مطابقة بتاريخ العراق (يدعم التسليم بعد منتصف الليل)
            _bd = _dt.fromisoformat(biz_date).date()
            s_iso = (_bd - _td(days=1)).isoformat() + "T00:00:00"
            e_iso = (_bd + _td(days=1)).isoformat() + "T23:59:59"
            bo_q = {
                "to_branch_id": target_branch_id,
                "status": "delivered",
                "delivered_at": {"$gte": s_iso, "$lte": e_iso},
            }
            if tenant_id:
                bo_q["tenant_id"] = tenant_id
            async for _bo in db.branch_orders_new.find(bo_q, {"_id": 0, "delivered_at": 1}):
                if iraq_date_from_utc(_bo.get("delivered_at")) == biz_date:
                    had_received = True
                    break
        
        if has_inv or had_received:
            count_q = {"branch_id": target_branch_id, "business_date": biz_date, "status": "submitted"}
            if tenant_id:
                count_q["tenant_id"] = tenant_id
            submitted = await db.branch_stock_counts.find_one(count_q, {"_id": 0, "id": 1})
            if not submitted:
                raise HTTPException(
                    status_code=409,
                    detail={
                        "code": "STOCK_COUNT_REQUIRED",
                        "message": "يجب إدخال الجرد اليومي للمنتجات قبل إغلاق الصندوق. اطلب من مسؤول المطبخ تسجيل الجرد.",
                        "branch_id": target_branch_id,
                        "business_date": biz_date,
                    },
                )
    
    denomination_values = {
        "250": 250, "500": 500, "1000": 1000, "5000": 5000,
        "10000": 10000, "25000": 25000, "50000": 50000
    }
    def _denom_value(denom):
        try:
            return denomination_values.get(denom) or float(denom)
        except (ValueError, TypeError):
            return 0
    closing_cash = sum(
        _denom_value(denom) * count
        for denom, count in close_data.denominations.items()
    )
    
    # جلب جميع طلبات الوردية - بالـ shift_id + الطلبات بدون shift_id في نفس الفترة والفرع
    base_status_filter = {"$nin": [OrderStatus.CANCELLED, "refunded"]}
    
    shift_order_query = {"shift_id": {"$in": consolidated_ids}, "status": base_status_filter}
    if tenant_id:
        shift_order_query["tenant_id"] = tenant_id
    
    shift_orders = await db.orders.find(shift_order_query).to_list(length=None)
    
    unlinked_query = {
        "created_at": {"$gte": shift_start},
        "status": base_status_filter,
        "$or": [{"shift_id": {"$exists": False}}, {"shift_id": None}, {"shift_id": ""}]
    }
    if tenant_id:
        unlinked_query["tenant_id"] = tenant_id
    if shift.get("branch_id"):
        unlinked_query["branch_id"] = shift["branch_id"]
    
    unlinked_orders = await db.orders.find(unlinked_query).to_list(length=None)
    
    seen_ids = set(o.get("id") for o in shift_orders if o.get("id"))
    for o in unlinked_orders:
        if o.get("id") and o["id"] not in seen_ids:
            shift_orders.append(o)
            seen_ids.add(o["id"])
    
    orders = shift_orders
    
    if not orders:
        fallback_query = {
            "cashier_id": shift_cashier_id,
            "created_at": {"$gte": shift_start},
            "status": base_status_filter
        }
        if tenant_id:
            fallback_query["tenant_id"] = tenant_id
        if shift.get("branch_id"):
            fallback_query["branch_id"] = shift["branch_id"]
        orders = await db.orders.find(fallback_query).to_list(length=None)
    
    cancelled_shift = {"shift_id": {"$in": consolidated_ids}, "status": OrderStatus.CANCELLED}
    if tenant_id:
        cancelled_shift["tenant_id"] = tenant_id
    cancelled_orders = await db.orders.find(cancelled_shift).to_list(length=None)
    
    cancelled_unlinked_query = {
        "created_at": {"$gte": shift_start},
        "status": OrderStatus.CANCELLED,
        "$or": [{"shift_id": {"$exists": False}}, {"shift_id": None}, {"shift_id": ""}]
    }
    if tenant_id:
        cancelled_unlinked_query["tenant_id"] = tenant_id
    if shift.get("branch_id"):
        cancelled_unlinked_query["branch_id"] = shift["branch_id"]
    cancelled_unlinked = await db.orders.find(cancelled_unlinked_query).to_list(length=None)
    
    seen_cancelled = set(o.get("id") for o in cancelled_orders if o.get("id"))
    for o in cancelled_unlinked:
        if o.get("id") and o["id"] not in seen_cancelled:
            cancelled_orders.append(o)
            seen_cancelled.add(o["id"])
    
    # جلب المرتجعات بشكل منفصل
    refunded_shift = {"shift_id": {"$in": consolidated_ids}, "status": "refunded"}
    if tenant_id:
        refunded_shift["tenant_id"] = tenant_id
    refunded_orders = await db.orders.find(refunded_shift).to_list(length=None)
    
    refunded_unlinked_query = {
        "created_at": {"$gte": shift_start},
        "status": "refunded",
        "$or": [{"shift_id": {"$exists": False}}, {"shift_id": None}, {"shift_id": ""}]
    }
    if tenant_id:
        refunded_unlinked_query["tenant_id"] = tenant_id
    if shift.get("branch_id"):
        refunded_unlinked_query["branch_id"] = shift["branch_id"]
    refunded_unlinked = await db.orders.find(refunded_unlinked_query).to_list(length=None)
    
    seen_refunded = set(o.get("id") for o in refunded_orders if o.get("id"))
    for o in refunded_unlinked:
        if o.get("id") and o["id"] not in seen_refunded:
            refunded_orders.append(o)
            seen_refunded.add(o["id"])
    
    total_refunds = sum(_safe_num(o.get("total")) for o in refunded_orders)
    refund_count = len(refunded_orders)

    
    total_sales = sum(_safe_num(o.get("total")) for o in orders)
    total_cost = sum(_safe_num(o.get("total_cost")) for o in orders)
    gross_profit = total_sales - total_cost
    cash_sales = sum(_safe_num(o.get("total")) for o in orders if o.get("payment_method") == PaymentMethod.CASH)
    card_sales = sum(_safe_num(o.get("total")) for o in orders if o.get("payment_method") == PaymentMethod.CARD)
    credit_sales = sum(_safe_num(o.get("total")) for o in orders if o.get("payment_method") == PaymentMethod.CREDIT and not o.get("delivery_app") and not o.get("is_delivery_company"))
    
    delivery_app_sales = {}
    for o in orders:
        if o.get("delivery_app") or o.get("delivery_app_name"):
            app_name = o.get("delivery_app_name") or o.get("delivery_app", "توصيل")
            if app_name not in delivery_app_sales:
                delivery_app_sales[app_name] = 0
            delivery_app_sales[app_name] += _safe_num(o.get("total"))
    
    driver_sales = sum(_safe_num(o.get("total")) for o in orders if o.get("order_type") == OrderType.DELIVERY and o.get("driver_id"))
    discounts_total = sum(_safe_num(o.get("discount")) for o in orders)
    
    cancelled_by = {}
    cancelled_amount = 0
    for o in cancelled_orders:
        cancelled_amount += _safe_num(o.get("total"))
        cancelled_by_id = o.get("cancelled_by", o.get("cashier_id"))
        if cancelled_by_id and cancelled_by_id not in cancelled_by:
            user = await db.users.find_one({"id": cancelled_by_id}, {"_id": 0, "full_name": 1})
            cancelled_by[cancelled_by_id] = {
                "user_id": cancelled_by_id,
                "user_name": user.get("full_name", "غير معروف") if user else "غير معروف",
                "count": 0,
                "total": 0
            }
        if cancelled_by_id and cancelled_by_id in cancelled_by:
            cancelled_by[cancelled_by_id]["count"] += 1
            cancelled_by[cancelled_by_id]["total"] += _safe_num(o.get("total"))
    
    expenses = await db.expenses.find(shift_expense_query(shift, tenant_id), {"_id": 0}).to_list(length=None)
    total_expenses = sum(_safe_num(e.get("amount")) for e in expenses)
    
    net_profit = gross_profit - total_expenses
    opening_cash = _safe_num(shift.get("opening_cash", shift.get("opening_balance", 0)))
    expected_cash = opening_cash + cash_sales - total_expenses
    cash_difference = closing_cash - expected_cash
    
    # 🔒 تقرير الأمان #9: موافقة إلزامية على فرق نقدي كبير (>5% من المبيعات، أو تجاوز حدّ مطلق).
    # الكاشير يُمنَع من إتمام إغلاق بفرق كبير دون موافقة المدير؛ المدير/المالك يُتمّه.
    _disc_threshold = total_sales * 0.05
    _ABS_DISC_FLOOR = 50000  # حدّ مطلق: أي فرق يتجاوزه يتطلب موافقة حتى لو المبيعات صفر
    discrepancy_approved_by = None
    _needs_approval = (total_sales > 0 and abs(cash_difference) > _disc_threshold) or (abs(cash_difference) > _ABS_DISC_FLOOR)
    if _needs_approval and not is_manager:
        # اعتماد المدير: يجب إدخال بريد المدير وكلمة مروره والتحقق منهما فعلياً.
        approved = False
        if bool(getattr(close_data, "force_close_with_discrepancy", False)):
            m_email = (getattr(close_data, "manager_email", "") or "").strip().lower()
            m_pass = getattr(close_data, "manager_password", "") or ""
            if m_email and m_pass:
                manager = await db.users.find_one({"email": m_email}, {"_id": 0})
                if manager:
                    m_role = manager.get("role", "")
                    m_hash = manager.get("password") or manager.get("password_hash") or ""
                    same_tenant = (not tenant_id) or manager.get("tenant_id") == tenant_id
                    if m_role in ["admin", "general_manager", "super_admin", "manager", "branch_manager"] \
                            and (same_tenant or m_role == "super_admin") \
                            and manager.get("is_active", True) \
                            and verify_password(m_pass, m_hash):
                        approved = True
                        discrepancy_approved_by = {
                            "id": manager.get("id"),
                            "name": manager.get("full_name") or manager.get("email"),
                            "email": manager.get("email"),
                            "role": m_role,
                            "at": datetime.now(timezone.utc).isoformat(),
                        }
        if not approved:
            raise HTTPException(status_code=409, detail={
                "code": "CASH_DISCREPANCY_APPROVAL_REQUIRED",
                "message": f"الفرق النقدي ({abs(cash_difference):,.0f} د.ع) يتجاوز 5% من المبيعات — يلزم موافقة المدير لإتمام الإغلاق",
                "difference": cash_difference,
                "expected_cash": expected_cash,
                "counted_cash": closing_cash,
                "threshold": _disc_threshold,
            })
    
    update_data = {
        "closing_cash": closing_cash,
        "expected_cash": expected_cash,
        "cash_difference": cash_difference,
        "total_sales": total_sales,
        "total_cost": total_cost,
        "gross_profit": gross_profit,
        "total_orders": len(orders),
        "cash_sales": cash_sales,
        "card_sales": card_sales,
        "credit_sales": credit_sales,
        "delivery_app_sales": delivery_app_sales,
        "driver_sales": driver_sales,
        "discounts_total": discounts_total,
        "cancelled_orders": len(cancelled_orders),
        "cancelled_amount": cancelled_amount,
        "cancelled_by": list(cancelled_by.values()),
        "total_refunds": total_refunds,
        "refund_count": refund_count,
        "total_expenses": total_expenses,
        "net_profit": net_profit,
        "ended_at": datetime.now(timezone.utc).isoformat(),
        "status": "closed",
        "notes": close_data.notes,
        "denominations": close_data.denominations,
        "discrepancy_approved_by": discrepancy_approved_by,
    }
    
    await db.shifts.update_one({"id": shift_id}, {"$set": update_data})
    
    # لا دمج إطلاقاً — كل وردية تُغلق مستقلة (بطلب المستخدم الصريح).
    updated_shift = await db.shifts.find_one({"id": shift_id}, {"_id": 0})
    updated_shift["branch_name"] = branch["name"] if branch else ""
    updated_shift["merged_shifts_count"] = 0
    
    # 📊 تقرير إغلاق الوردية للمالك (واتساب + بريد + جرس) — قابل للتحكم من SuperAdmin
    try:
        import asyncio as _aio
        _closing_payload = {
            "total_sales": total_sales,
            "cash_sales": cash_sales,
            "card_sales": card_sales,
            "credit_sales": credit_sales,
            "delivery_sales": sum(delivery_app_sales.values()) if delivery_app_sales else 0,
            "expected_cash": expected_cash,
            "actual_cash": closing_cash,
            "closing_cash": closing_cash,
            "total_expenses": total_expenses,
            "difference": cash_difference,
            "orders_count": len(orders),
            "business_date": shift.get("business_date"),
            "branch_name": branch["name"] if branch else "",
        }
        _aio.create_task(_send_shift_close_report(db, updated_shift, _closing_payload, tenant_id))
        # 🚨 تنبيه فرق الصندوق لمدير المشروع (المؤسسة فقط)
        from routes.project_daily_summary import send_cash_diff_alert
        _aio.create_task(send_cash_diff_alert({
            **_closing_payload, "tenant_id": tenant_id, "branch_id": shift.get("branch_id"),
            "project_id": shift.get("project_id"), "shift_id": shift.get("id"),
            "cashier_name": shift.get("cashier_name"),
        }))
    except Exception as _e:
        logger.warning(f"post cash-register close notify failed: {_e}")
    
    return updated_shift

@router.get("/shifts/active-shift-details")
async def get_active_shift_details(shift_id: Optional[str] = None, cashier_id: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    """جلب تفاصيل وردية (نشطة أو محددة) مع حساب المبيعات والمصاريف الفعلية"""
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    
    # البحث عن الوردية
    if shift_id:
        shift_query = {"id": shift_id}
    elif cashier_id:
        shift_query = {"cashier_id": cashier_id, "status": "open"}
    else:
        shift_query = {"cashier_id": current_user["id"], "status": "open"}
    
    if tenant_id:
        shift_query["tenant_id"] = tenant_id
    
    shift = await db.shifts.find_one(shift_query, {"_id": 0})
    
    if not shift:
        return None
    
    shift_start = shift.get("started_at") or shift.get("opened_at") or ""
    shift_cashier_id = shift.get("cashier_id") or current_user.get("id")
    
    # جلب الطلبات للوردية
    order_query = {"shift_id": shift["id"], "status": {"$nin": [OrderStatus.CANCELLED, "cancelled", "canceled", "deleted"]}}
    if tenant_id:
        order_query["tenant_id"] = tenant_id
    
    orders = await db.orders.find(order_query).to_list(length=None)
    
    if not orders:
        fallback_query = {
            "cashier_id": shift_cashier_id,
            "created_at": {"$gte": shift_start},
            "status": {"$nin": [OrderStatus.CANCELLED, "cancelled", "canceled", "deleted"]}
        }
        if tenant_id:
            fallback_query["tenant_id"] = tenant_id
        if shift.get("branch_id"):
            fallback_query["branch_id"] = shift["branch_id"]
        orders = await db.orders.find(fallback_query).to_list(length=None)
    
    # حساب المبيعات
    total_sales = sum(_safe_num(o.get("total")) for o in orders)
    cash_sales = sum(_safe_num(o.get("total")) for o in orders if o.get("payment_method") == PaymentMethod.CASH and not o.get("delivery_app"))
    card_sales = sum(_safe_num(o.get("total")) for o in orders if o.get("payment_method") == PaymentMethod.CARD)
    # الآجل = فقط الطلبات الغير توصيل
    credit_sales = sum(_safe_num(o.get("total")) for o in orders if o.get("payment_method") == PaymentMethod.CREDIT and not o.get("delivery_app") and o.get("order_type") != "delivery")
    
    # شركات التوصيل
    delivery_app_sales = {}
    for o in orders:
        app_name = o.get("delivery_app_name") or o.get("delivery_app")
        if app_name:
            if app_name not in delivery_app_sales:
                delivery_app_sales[app_name] = 0
            delivery_app_sales[app_name] += _safe_num(o.get("total"))
    
    # جلب المصاريف (بدون المرتجعات)
    expenses_query = {
        "created_by": shift_cashier_id,
        "category": {"$ne": "refund"},
        "created_at": {"$gte": shift_start}
    }
    if tenant_id:
        expenses_query["tenant_id"] = tenant_id
    if shift.get("branch_id"):
        expenses_query["branch_id"] = shift["branch_id"]
    
    expenses = await db.expenses.find(expenses_query, {"_id": 0}).to_list(length=None)
    total_expenses = sum(_safe_num(e.get("amount")) for e in expenses)
    
    # جلب المرتجعات
    refund_query = {"cashier_id": shift_cashier_id, "created_at": {"$gte": shift_start}}
    if tenant_id:
        refund_query["tenant_id"] = tenant_id
    refund_orders = await db.orders.find({
        **{"status": "refunded"},
        "cashier_id": shift_cashier_id,
        "created_at": {"$gte": shift_start},
        **({"tenant_id": tenant_id} if tenant_id else {})
    }).to_list(length=None)
    total_refunds = sum(_safe_num(r.get("total")) for r in refund_orders)
    
    # جلب الإلغاءات
    cancelled_orders = await db.orders.find({
        "status": {"$in": ["cancelled", "canceled", "deleted"]},
        "cashier_id": shift_cashier_id,
        "created_at": {"$gte": shift_start},
        **({"tenant_id": tenant_id} if tenant_id else {})
    }).to_list(length=None)
    total_cancellations = sum(_safe_num(c.get("total")) for c in cancelled_orders)
    
    opening_cash = _safe_num(shift.get("opening_cash", shift.get("opening_balance", 0)))
    expected_cash = opening_cash + cash_sales - total_expenses
    
    shift["total_sales"] = total_sales
    shift["total_orders"] = len(orders)
    shift["cash_sales"] = cash_sales
    shift["card_sales"] = card_sales
    shift["credit_sales"] = credit_sales
    shift["delivery_app_sales"] = delivery_app_sales
    shift["total_expenses"] = total_expenses
    shift["total_refunds"] = total_refunds
    shift["refund_count"] = len(refund_orders)
    shift["total_cancellations"] = total_cancellations
    shift["cancelled_orders"] = len(cancelled_orders)
    shift["expected_cash"] = expected_cash
    shift["opening_cash"] = opening_cash
    
    return shift



# ==================== INTEGRITY CHECK (فحص السلامة اليومي) ====================
# يقارن مجاميع كل شفت مغلق مع الطلبات والمصاريف الفعلية وسجل إغلاق الصندوق.
# قراءة فقط — لا يعدّل أي بيانات ولا يغيّر قواعد الحساب المعتمدة.

async def _recompute_shift_actuals(db, shift: dict) -> dict:
    """إعادة حساب مبيعات/مصاريف الوردية من السجلات الفعلية بنفس منطق الإغلاق حرفياً."""
    shift_id = shift.get("id")
    shift_cashier = shift.get("cashier_id")
    shift_tenant = shift.get("tenant_id")
    shift_branch = shift.get("branch_id")
    shift_start = shift.get("started_at") or shift.get("opened_at") or ""
    shift_end_time = shift.get("ended_at") or datetime.now(timezone.utc).isoformat()

    orders_query = {
        "status": {"$nin": [OrderStatus.CANCELLED, "canceled", "deleted"]},
        "$or": [
            {"shift_id": shift_id},
            {
                "shift_id": {"$in": [None, ""]},
                "cashier_id": shift_cashier,
                "created_at": {"$gte": shift_start, "$lte": shift_end_time},
            },
        ],
    }
    if shift_tenant:
        orders_query["tenant_id"] = shift_tenant
    if shift_branch:
        orders_query["branch_id"] = shift_branch
    all_orders_raw = await db.orders.find(orders_query, {"_id": 0, "total": 1, "status": 1}).to_list(length=None)
    orders = [o for o in all_orders_raw if o.get("status") != "refunded"]
    actual_sales = sum(_safe_num(o.get("total")) for o in orders)

    expenses_query = {
        "branch_id": shift_branch,
        "category": {"$ne": "refund"},
        "created_at": {"$gte": shift_start, "$lte": shift_end_time},
        "$or": [
            {"cashier_id": shift_cashier},
            {"created_by": shift_cashier},
            {"cashier_id": {"$exists": False}, "created_by": {"$exists": False}},
        ],
    }
    if shift_tenant:
        expenses_query["tenant_id"] = shift_tenant
    expenses = await db.expenses.find(expenses_query, {"_id": 0, "amount": 1}).to_list(length=None)
    actual_expenses = sum(_safe_num(e.get("amount")) for e in expenses)

    return {"actual_sales": actual_sales, "actual_expenses": actual_expenses, "actual_orders": len(orders)}


async def _integrity_rows_for_shifts(db, shifts: list):
    rows = []
    mismatch_count = 0
    TOL = 1.0
    for s in shifts:
        actual = await _recompute_shift_actuals(db, s)
        stored_sales = _safe_num(s.get("total_sales"))
        stored_exp = _safe_num(s.get("total_expenses"))
        stored_orders = int(s.get("total_orders") or 0)
        closing = await db.cash_register_closings.find_one(
            {"shift_id": s.get("id")},
            {"_id": 0, "total_sales": 1, "total_expenses": 1, "business_date": 1, "difference": 1},
            sort=[("closed_at", -1)]
        )
        issues = []
        if abs(stored_sales - actual["actual_sales"]) > TOL:
            issues.append(f"مبيعات الشفت {stored_sales:,.0f} ≠ الطلبات الفعلية {actual['actual_sales']:,.0f}")
        if abs(stored_exp - actual["actual_expenses"]) > TOL:
            issues.append(f"مصاريف الشفت {stored_exp:,.0f} ≠ المصاريف الفعلية {actual['actual_expenses']:,.0f}")
        if stored_orders != actual["actual_orders"]:
            issues.append(f"عدد الطلبات {stored_orders} ≠ الفعلي {actual['actual_orders']}")
        if closing:
            if abs(_safe_num(closing.get("total_sales")) - stored_sales) > TOL:
                issues.append(f"مبيعات تقرير الإغلاق {_safe_num(closing.get('total_sales')):,.0f} ≠ بطاقة الشفت {stored_sales:,.0f}")
            c_bd = closing.get("business_date")
            if c_bd and s.get("business_date") and c_bd != s.get("business_date"):
                issues.append(f"يوم تقرير الإغلاق {c_bd} ≠ يوم الشفت {s.get('business_date')}")
        elif not s.get("auto_close_reason"):
            issues.append("لا يوجد سجل إغلاق مطابق لهذا الشفت")
        ok = len(issues) == 0
        if not ok:
            mismatch_count += 1
        rows.append({
            "shift_id": s.get("id"),
            "cashier_name": s.get("cashier_name", ""),
            "branch_id": s.get("branch_id"),
            "business_date": s.get("business_date"),
            "status": "ok" if ok else "mismatch",
            "stored": {"total_sales": stored_sales, "total_expenses": stored_exp, "total_orders": stored_orders},
            "actual": {"total_sales": actual["actual_sales"], "total_expenses": actual["actual_expenses"], "total_orders": actual["actual_orders"]},
            "closing_found": bool(closing),
            "issues": issues,
        })
    return rows, mismatch_count


async def _notify_integrity_mismatches(db, tenant_id, rows) -> int:
    """إشعار جرس دائماً + واتساب/بريد للمالك حسب تفضيلات الإشعارات (لا يُرسل واتساب/بريد افتراضياً)."""
    import asyncio
    import whatsapp_free as _wa_free
    bad = [r for r in rows if r["status"] == "mismatch"]
    if not bad:
        return 0
    prefs = await _get_notification_prefs(db, tenant_id)
    sent = 0
    for r in bad:
        exists = await db.notifications.find_one(
            {"type": "integrity_alert", "data.shift_id": r["shift_id"]}, {"_id": 0, "id": 1}
        )
        if exists:
            continue
        # 🔔 الجرس: يبقى دائماً للمراجعة الفنية (كنا نعتمده كسجل داخلي)
        if prefs.get("integrity_check_bell", True):
            await db.notifications.insert_one({
                "id": str(uuid.uuid4()),
                "type": "integrity_alert",
                "title": "⚠️ عدم تطابق في حسابات شفت",
                "message": f"شفت {r['cashier_name']} ({r['business_date']}): " + " | ".join(r["issues"])[:400],
                "tenant_id": tenant_id,
                "data": {"shift_id": r["shift_id"], "cashier_name": r["cashier_name"], "business_date": r["business_date"], "issues": r["issues"]},
                "is_read": False,
                "created_at": datetime.now(timezone.utc).isoformat(),
            })
        sent += 1
    # 📱 واتساب/بريد: فقط لو المالك فعّلها (معطّل افتراضياً — استُبدل بتقرير الوردية اليومي)
    if sent and tenant_id and prefs.get("integrity_check_whatsapp", False):
        tn = await db.tenants.find_one({"id": tenant_id}, {"_id": 0, "owner_phone": 1, "name": 1}) or {}
        if tn.get("owner_phone"):
            lines = "\n".join(f"• {r['cashier_name']} ({r['business_date']}): {r['issues'][0]}" for r in bad[:5])
            msg = (
                f"⚠️ فحص السلامة — {tn.get('name', 'نظامك')}\n\n"
                f"اكتُشف عدم تطابق في {len(bad)} شفت:\n{lines}\n\n"
                f"راجع: التقارير ← إغلاق الصندوق ← فحص السلامة."
            )
            try:
                asyncio.create_task(_wa_free.send_message(
                    tn["owner_phone"], msg,
                    purpose="integrity_check", tenant_id=tenant_id,
                    title="⚠️ فحص السلامة",
                ))
            except Exception:
                pass
    return sent


@router.get("/integrity/shifts-check")
async def integrity_shifts_check(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    branch_id: Optional[str] = None,
    notify: bool = False,
    current_user: dict = Depends(get_current_user)
):
    """فحص سلامة الحسابات لفترة محددة — مقارنة الشفتات المغلقة مع الطلبات/المصاريف/سجل الإغلاق."""
    if current_user.get("role") not in [UserRole.ADMIN, UserRole.GENERAL_MANAGER, UserRole.MANAGER, UserRole.SUPER_ADMIN, "branch_manager"]:
        raise HTTPException(status_code=403, detail="غير مصرح")
    db = get_database()
    tenant_id = get_user_tenant_id(current_user)
    q = build_tenant_query(current_user, {"status": "closed"})
    if branch_id and branch_id not in ("all", "*", ""):
        q["branch_id"] = branch_id
    sd = start_date or iraq_date_from_utc()
    ed = end_date or sd
    q["$or"] = [
        {"business_date": {"$gte": sd, "$lte": ed}},
        {"business_date": {"$exists": False}, "started_at": {"$gte": sd, "$lte": ed + "T23:59:59"}},
    ]
    shifts = await db.shifts.find(q, {"_id": 0}).sort("started_at", -1).to_list(length=None)
    rows, mismatch_count = await _integrity_rows_for_shifts(db, shifts)
    notified = 0
    if notify and mismatch_count:
        notified = await _notify_integrity_mismatches(db, tenant_id, rows)
    return {
        "start_date": sd,
        "end_date": ed,
        "checked": len(rows),
        "ok_count": len(rows) - mismatch_count,
        "mismatch_count": mismatch_count,
        "notified": notified,
        "rows": rows,
    }


async def run_startup_integrity_check(db) -> int:
    """فحص تلقائي عند كل إقلاع لليومين الأخيرين لكل مستأجر + تنبيه المالك (نظام + واتساب) عند عدم التطابق."""
    from datetime import timedelta as _td
    today = iraq_date_from_utc()
    yest = (datetime.now(timezone.utc) + _td(hours=3) - _td(days=1)).strftime("%Y-%m-%d")
    shifts = await db.shifts.find(
        {"status": "closed", "business_date": {"$in": [today, yest]}}, {"_id": 0}
    ).to_list(length=None)
    by_tenant = {}
    for s in shifts:
        by_tenant.setdefault(s.get("tenant_id"), []).append(s)
    total_alerts = 0
    for tid, tshifts in by_tenant.items():
        rows, mc = await _integrity_rows_for_shifts(db, tshifts)
        if mc:
            total_alerts += await _notify_integrity_mismatches(db, tid, rows)
    if total_alerts:
        logger.info(f"🛡 integrity check: أُنشئ {total_alerts} تنبيه عدم تطابق")
    return total_alerts
