import React, { useState, useEffect } from 'react';
import { API_URL, BACKEND_URL } from '../utils/api';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { localAgent } from '../utils/localAgent';
import { formatPrice } from '../utils/currency';
import { useTranslation } from '../hooks/useTranslation';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '../components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { ScrollArea } from '../components/ui/scroll-area';
import { Separator } from '../components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Switch } from '../components/ui/switch';
import {
  Building2,
  Users,
  ShoppingCart,
  DollarSign,
  Plus,
  Minus,
  Search,
  Eye,
  EyeOff,
  Edit,
  Trash2,
  RefreshCw,
  Key,
  Power,
  PowerOff,
  Copy,
  Check,
  Crown,
  TrendingUp,
  Calendar,
  Mail,
  Phone,
  Globe,
  LogOut,
  Settings,
  BarChart3,
  ArrowLeft,
  Activity,
  Clock,
  Package,
  AlertTriangle,
  ExternalLink,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Ban,
  LogIn,
  UserCheck,
  Layers,
  RotateCcw,
  Image,
  Image as ImageIcon,
  Palette,
  Upload,
  Play,
  Pause,
  Move,
  Maximize,
  X,
  Send,
  Receipt,
  Loader2,
  Crop,
  // Icons for features modal
  Monitor,
  LayoutGrid,
  FileText,
  Wallet,
  Truck,
  ChefHat,
  ArrowLeftRight,
  Headphones,
  Gift,
  Tag,
  UtensilsCrossed,
  CalendarDays,
  BrainCircuit,
  GitBranch,
  Star,
  User,
  FolderTree,
  Printer,
  Bell,
  MessageSquare,
  Sparkles,
  QrCode,
  Save,
  Coins,
  Banknote,
  ArrowUpDown,
  Languages,
  AlertCircle,
  Store,
  Cog,
  Boxes,
  CreditCard,
  Fingerprint
} from 'lucide-react';
import { toast, Toaster } from 'sonner';
import ImageCropper from '../components/ImageCropper';
import PhoneCountryInput from '../components/PhoneCountryInput';

const API = API_URL;

// دالة لتحويل الخطأ إلى نص
const getErrorMessage = (error) => {
  const detail = error?.response?.data?.detail;
  if (!detail) return error?.message || 'حدث خطأ';
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail.map(d => d.msg || d.message || JSON.stringify(d)).join(', ');
  }
  if (typeof detail === 'object') {
    return detail.msg || detail.message || JSON.stringify(detail);
  }
  return String(detail);
};

// مفتاح Super Admin السري
const SUPER_ADMIN_SECRET = "271018";

// ==================== لوحة تفضيلات إشعارات المالك ====================
function NotifRow({ id, k, label, hint, color, prefs, saving, onToggle }) {
  return (
    <div className="flex items-center justify-between p-3 bg-[#1A284E]/30 rounded-lg" data-testid={`notif-row-${id}`}>
      <div>
        <p className={`font-medium text-sm ${color || 'text-white'}`}>{label}</p>
        {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
      </div>
      <Switch checked={!!prefs[k]} onCheckedChange={() => onToggle(k)} disabled={saving} data-testid={`notif-toggle-${k}`} />
    </div>
  );
}

function NotificationPrefsPanel() {
  const { t } = useTranslation();
  const [prefs, setPrefs] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_URL}/system/notification-preferences`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        withCredentials: true,
      });
      setPrefs(res.data.preferences);
    } catch (e) {
      setError(getErrorMessage(e?.response?.data?.detail || t('فشل تحميل الإعدادات')));
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => { load(); }, []);

  const toggle = async (key) => {
    if (!prefs) return;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next); // optimistic
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      await axios.put(`${API_URL}/system/notification-preferences`, { [key]: next[key] }, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        withCredentials: true,
      });
    } catch (e) {
      setPrefs(prefs); // rollback
      setError(getErrorMessage(e?.response?.data?.detail || t('فشل حفظ الإعدادات')));
    } finally {
      setSaving(false);
    }
  };

  if (loading || !prefs) {
    return <div className="text-gray-400 text-sm p-4" data-testid="notif-prefs-loading">{t('جاري التحميل...')}</div>;
  }

  return (
    <div className="space-y-4" data-testid="notification-prefs-panel">
      <h3 className="font-bold text-amber-400 border-b border-[#2A3A66] pb-2">
        {t('تقرير الوردية اليومي')}
      </h3>
      <p className="text-xs text-gray-400">
        {t('يُرسل تقرير مفصّل للمبيعات والنقد والفرق بعد إغلاق كل وردية مباشرة.')}
      </p>
      <NotifRow id="shift-wa" k="shift_close_report_whatsapp" label={t('واتساب — تقرير الوردية')} hint={t('يُرسَل تلقائياً لرقم واتساب المالك عند إغلاق كل وردية')} color="text-green-400" prefs={prefs} saving={saving} onToggle={toggle} />
      <NotifRow id="shift-email" k="shift_close_report_email" label={t('بريد إلكتروني — تقرير الوردية')} hint={t('يُرسل نسخة HTML إلى بريد الاسترداد')} color="text-blue-400" prefs={prefs} saving={saving} onToggle={toggle} />
      <NotifRow id="shift-bell" k="shift_close_report_bell" label={t('جرس اللوحة — تقرير الوردية')} hint={t('إشعار داخل النظام')} color="text-amber-400" prefs={prefs} saving={saving} onToggle={toggle} />

      <h3 className="font-bold text-red-400 border-b border-[#2A3A66] pb-2 mt-6">
        {t('فحص السلامة الفني')}
      </h3>
      <p className="text-xs text-gray-400">
        {t('رسائل مقارنة الشفت مع الطلبات/المصاريف — كانت تُرسل تلقائياً وتُزعج. الآن مُعطَّلة افتراضياً؛ يبقى الجرس فقط للمراجعة الفنية.')}
      </p>
      <NotifRow id="integ-wa" k="integrity_check_whatsapp" label={t('واتساب — فحص السلامة')} hint={t('غير مُوصى به — استخدم تقرير الوردية بدلاً منه')} color="text-red-400" prefs={prefs} saving={saving} onToggle={toggle} />
      <NotifRow id="integ-email" k="integrity_check_email" label={t('بريد إلكتروني — فحص السلامة')} color="text-red-400" prefs={prefs} saving={saving} onToggle={toggle} />
      <NotifRow id="integ-bell" k="integrity_check_bell" label={t('جرس اللوحة — فحص السلامة')} hint={t('يبقى فعّالاً افتراضياً للمراجعة الداخلية')} color="text-amber-400" prefs={prefs} saving={saving} onToggle={toggle} />

      {error && <p className="text-red-400 text-sm p-3 bg-red-500/10 border border-red-500/30 rounded" data-testid="notif-prefs-error">{error}</p>}
      {saving && <p className="text-gray-400 text-xs" data-testid="notif-prefs-saving">{t('جاري الحفظ...')}</p>}
    </div>
  );
}

// ==================== سجل الرسائل المُرسَلة (WhatsApp + Email + Bell) ====================
function MessagesLogCard() {
  const { t } = useTranslation();
  const [data, setData] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [channel, setChannel] = React.useState('all');
  const [days, setDays] = React.useState(7);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const params = new URLSearchParams();
      if (channel && channel !== 'all') params.set('channel', channel);
      params.set('days', String(days));
      params.set('limit', '200');
      const res = await axios.get(`${API_URL}/system/messages-log?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        withCredentials: true,
      });
      setData(res.data);
    } catch (e) {
      setError(getErrorMessage(e?.response?.data?.detail || t('فشل تحميل السجل')));
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => { load(); }, [channel, days]);

  const channelBadge = (ch) => {
    const map = {
      whatsapp: { c: 'bg-green-500/20 text-green-400', l: 'واتساب', i: 'fa-brands fa-whatsapp' },
      email: { c: 'bg-blue-500/20 text-blue-400', l: 'بريد', i: 'fa-solid fa-envelope' },
      bell: { c: 'bg-amber-500/20 text-amber-400', l: 'جرس', i: 'fa-solid fa-bell' },
    };
    const m = map[ch] || { c: 'bg-gray-500/20 text-gray-400', l: ch, i: 'fa-solid fa-message' };
    return (
      <Badge className={`${m.c} text-xs`} data-testid={`msg-channel-${ch}`}>
        <i className={`${m.i} ml-1`} /> {t(m.l)}
      </Badge>
    );
  };

  const statusBadge = (st) => {
    const c = st === 'sent' ? 'bg-emerald-500/20 text-emerald-400'
      : st === 'failed' ? 'bg-red-500/20 text-red-400'
      : 'bg-gray-500/20 text-gray-400';
    return <Badge className={`${c} text-xs`}>{t(st)}</Badge>;
  };

  return (
    <Card className="bg-[#0F1A3A] border-[#2A3A66]" data-testid="messages-log-card">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-amber-400 flex items-center gap-2">
            <i className="fa-solid fa-inbox" /> {t('سجل الرسائل المُرسَلة')}
          </CardTitle>
          <CardDescription className="text-gray-400 text-xs mt-1">
            {t('كل رسائل الواتساب والبريد والجرس التي أُرسلت إليك — للاستعلام والمراجعة')}
          </CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={load} disabled={loading} className="border-[#2A3A66]" data-testid="refresh-messages-log-btn">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* الفلاتر */}
        <div className="flex flex-wrap gap-2 items-center">
          <Select value={channel} onValueChange={setChannel}>
            <SelectTrigger className="w-40 bg-[#1A284E]/40 border-[#2A3A66] text-white" data-testid="msg-channel-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('كل القنوات')}</SelectItem>
              <SelectItem value="whatsapp">{t('واتساب')}</SelectItem>
              <SelectItem value="email">{t('بريد إلكتروني')}</SelectItem>
              <SelectItem value="bell">{t('الجرس')}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={String(days)} onValueChange={(v) => setDays(parseInt(v))}>
            <SelectTrigger className="w-40 bg-[#1A284E]/40 border-[#2A3A66] text-white" data-testid="msg-days-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">{t('اليوم')}</SelectItem>
              <SelectItem value="3">{t('آخر 3 أيام')}</SelectItem>
              <SelectItem value="7">{t('آخر أسبوع')}</SelectItem>
              <SelectItem value="30">{t('آخر شهر')}</SelectItem>
              <SelectItem value="90">{t('آخر 3 أشهر')}</SelectItem>
            </SelectContent>
          </Select>
          {data?.stats && (
            <div className="ml-auto flex gap-2 text-xs">
              <Badge className="bg-emerald-500/20 text-emerald-400" data-testid="msg-stat-sent">{t('نجحت')}: {data.stats.by_status?.sent || 0}</Badge>
              <Badge className="bg-red-500/20 text-red-400" data-testid="msg-stat-failed">{t('فشلت')}: {data.stats.by_status?.failed || 0}</Badge>
              <Badge className="bg-teal-500/20 text-teal-400" data-testid="msg-stat-total">{t('الإجمالي')}: {data.stats.total}</Badge>
            </div>
          )}
        </div>

        {error && <p className="text-red-400 text-sm p-2 bg-red-500/10 border border-red-500/30 rounded" data-testid="msg-log-error">{error}</p>}

        {(!data?.items || data.items.length === 0) ? (
          <p className="text-gray-400 text-sm text-center py-6" data-testid="msg-log-empty">
            {loading ? t('جاري التحميل...') : t('لا توجد رسائل ضمن المعايير المحددة')}
          </p>
        ) : (
          <div className="space-y-1 max-h-[520px] overflow-y-auto pr-1" data-testid="msg-log-list">
            {data.items.map((m, i) => (
              <div key={m.id || i} className="p-2 bg-[#1A284E]/30 rounded border border-[#2A3A66] text-sm" data-testid={`msg-item-${i}`}>
                <div className="flex items-center justify-between mb-1 gap-2">
                  <div className="flex items-center gap-2">
                    {channelBadge(m.channel)}
                    {statusBadge(m.status)}
                    <span className="text-gray-400 text-xs">{m.sent_at ? new Date(m.sent_at).toLocaleString('ar-IQ') : ''}</span>
                  </div>
                  {m.purpose && <span className="text-xs text-gray-500">{m.purpose}</span>}
                </div>
                <p className="text-white text-sm font-medium truncate">{m.subject || m.message?.slice(0, 80) || ''}</p>
                <p className="text-gray-400 text-xs mt-1">{t('إلى')}: <span dir="ltr">{m.to}</span></p>
                {m.error && <p className="text-red-400 text-xs mt-1" data-testid={`msg-error-${i}`}><i className="fa-solid fa-triangle-exclamation ml-1" />{m.error}</p>}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ==================== لوحة صحّة أجهزة البصمة ====================
function BiometricHealthCard() {
  const { t } = useTranslation();
  const [data, setData] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_URL}/biometric/health?offline_after_minutes=15`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        withCredentials: true,
      });
      setData(res.data);
    } catch (e) {
      setError(getErrorMessage(e?.response?.data?.detail || t('فشل تحميل حالة الأجهزة')));
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => { load(); const t2 = setInterval(load, 30000); return () => clearInterval(t2); }, []);

  if (loading && !data) return <div className="text-gray-400 text-sm p-4" data-testid="bio-health-loading">{t('جاري التحميل...')}</div>;
  if (error) return <p className="text-red-400 text-sm p-3 bg-red-500/10 border border-red-500/30 rounded" data-testid="bio-health-error">{error}</p>;
  if (!data) return null;

  const totals = data.totals || {};
  const branches = data.branches || [];

  return (
    <Card className="bg-[#0F1A3A] border-[#2A3A66]" data-testid="biometric-health-card">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-amber-400 flex items-center gap-2">
            <span>🖐</span>
            {t('صحّة أجهزة البصمة')}
          </CardTitle>
          <CardDescription className="text-gray-400 text-xs mt-1">
            {t('حالة كل الأجهزة عبر جميع الفروع، تحديث تلقائي كل 30 ثانية')}
          </CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={load} disabled={loading} className="border-[#2A3A66]" data-testid="refresh-bio-health-btn">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-7 gap-2 text-center">
          <div className="p-2 bg-blue-500/10 border border-blue-500/30 rounded" data-testid="bio-total-devices">
            <p className="text-2xl font-bold text-blue-400">{totals.devices_total || 0}</p>
            <p className="text-xs text-gray-400">{t('إجمالي الأجهزة')}</p>
          </div>
          <div className="p-2 bg-green-500/10 border border-green-500/30 rounded" data-testid="bio-active-devices">
            <p className="text-2xl font-bold text-green-400">{totals.devices_active || 0}</p>
            <p className="text-xs text-gray-400">{t('نشطة')}</p>
          </div>
          <div className="p-2 bg-red-500/10 border border-red-500/30 rounded" data-testid="bio-offline-devices">
            <p className="text-2xl font-bold text-red-400">{totals.devices_offline || 0}</p>
            <p className="text-xs text-gray-400">{t('غير متصلة')}</p>
          </div>
          <div className="p-2 bg-amber-500/10 border border-amber-500/30 rounded" data-testid="bio-pending-jobs">
            <p className="text-2xl font-bold text-amber-400">{totals.pending || 0}</p>
            <p className="text-xs text-gray-400">{t('معلقة')}</p>
          </div>
          <div className="p-2 bg-purple-500/10 border border-purple-500/30 rounded" data-testid="bio-processing-jobs">
            <p className="text-2xl font-bold text-purple-400">{totals.processing || 0}</p>
            <p className="text-xs text-gray-400">{t('جارية')}</p>
          </div>
          <div className="p-2 bg-emerald-500/10 border border-emerald-500/30 rounded" data-testid="bio-completed-jobs">
            <p className="text-2xl font-bold text-emerald-400">{totals.completed || 0}</p>
            <p className="text-xs text-gray-400">{t('مكتملة')}</p>
          </div>
          <div className="p-2 bg-orange-500/10 border border-orange-500/30 rounded" data-testid="bio-failed-jobs">
            <p className="text-2xl font-bold text-orange-400">{totals.failed || 0}</p>
            <p className="text-xs text-gray-400">{t('فشلت')}</p>
          </div>
        </div>

        {branches.length === 0 ? (
          <p className="text-gray-400 text-sm text-center py-4" data-testid="bio-no-branches">{t('لا توجد أجهزة بصمة مُسجَّلة')}</p>
        ) : (
          <div className="space-y-2">
            {branches.map((br) => (
              <div key={br.branch_id} className="p-3 bg-[#1A284E]/30 rounded border border-[#2A3A66]" data-testid={`bio-branch-${br.branch_id}`}>
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <p className="font-medium text-white">{br.branch_name || t('فرع')} <span className="text-xs text-gray-400">— {br.devices_total} {t('جهاز')}</span></p>
                    <p className="text-xs text-gray-400">{t('آخر مزامنة')}: {br.last_sync ? new Date(br.last_sync).toLocaleString('ar-IQ') : t('لم تتم بعد')}</p>
                  </div>
                  <div className="flex gap-1 text-xs">
                    <Badge className="bg-green-500/20 text-green-400">{br.devices_active} {t('نشط')}</Badge>
                    {br.devices_offline > 0 && <Badge className="bg-red-500/20 text-red-400">{br.devices_offline} offline</Badge>}
                    {(br.queue?.pending || 0) > 0 && <Badge className="bg-amber-500/20 text-amber-400">{br.queue.pending} {t('معلق')}</Badge>}
                  </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-1 text-xs">
                  {(br.devices || []).map((d) => (
                    <div key={d.id} className={`p-2 rounded border ${d.is_offline ? 'border-red-500/30 bg-red-500/5' : 'border-green-500/30 bg-green-500/5'}`} data-testid={`bio-device-${d.id}`}>
                      <p className="font-medium truncate">{d.name}</p>
                      <p className="text-gray-400 truncate">{d.ip_address} • {d.model_name || d.device_type}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function SuperAdmin() {
  const navigate = useNavigate();
  const { t, lang, isRTL } = useTranslation();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [token, setToken] = useState(localStorage.getItem('super_admin_token'));
  // ✅ حالة تحقق أولية من التوكن — منع إعادة التوجيه قبل انتهاء التحقق
  const [verifyingToken, setVerifyingToken] = useState(!!localStorage.getItem('super_admin_token'));
  const [user, setUser] = useState(null);
  
  // Login/Register states
  const [showRegister, setShowRegister] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: '', password: '', secret_key: '' });
  // ✅ حالة تحقق ثنائي OTP لتدفق /super-admin/login
  const [otpChallenge, setOtpChallenge] = useState(null); // {verification_id, channel, destination_masked}
  const [otpCode, setOtpCode] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpResending, setOtpResending] = useState(false);
  const [registerForm, setRegisterForm] = useState({ email: '', password: '', full_name: '', secret_key: '' });
  const [loading, setLoading] = useState(false);
  
  // Data states
  const [tenants, setTenants] = useState([]);
  const [stats, setStats] = useState(null);
  const [selectedTenant, setSelectedTenant] = useState(null);
  // ⭐ أكتوبر 2026: Dialog تحويل مستوى الحساب (تجريبي/عميل فعال/مؤسسة)
  const [showChangeTier, setShowChangeTier] = useState(false);
  const [tierForm, setTierForm] = useState({
    account_tier: 'customer',
    max_projects: 1,
    max_branches_per_project: 5,
    max_users_per_branch: 10,
    max_admins_per_project: 1,
  });
  const [tierSaving, setTierSaving] = useState(false);
  const [tenantDetails, setTenantDetails] = useState(null);
  const [liveStats, setLiveStats] = useState(null);
  
  // Modal states
  const [showNewTenant, setShowNewTenant] = useState(false);
  const [showTenantDetails, setShowTenantDetails] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showLiveView, setShowLiveView] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showResetSalesConfirm, setShowResetSalesConfirm] = useState(false);
  const [showResetBranchDialog, setShowResetBranchDialog] = useState(false);
  const [tenantBranches, setTenantBranches] = useState([]);
  const [confirmBranchReset, setConfirmBranchReset] = useState(null); // {branch, tenant_id}
  const [showResetInventoryConfirm, setShowResetInventoryConfirm] = useState(false);
  const [showResetHRConfirm, setShowResetHRConfirm] = useState(false);
  const [showEditTenant, setShowEditTenant] = useState(false);
  const [showInvoiceSettings, setShowInvoiceSettings] = useState(false);
  
  // System logo upload states
  const [systemLogoFile, setSystemLogoFile] = useState(null);
  const [systemLogoPreview, setSystemLogoPreview] = useState('');
  const [uploadingSystemLogo, setUploadingSystemLogo] = useState(false);
  
  // Image Cropper states
  const [showImageCropper, setShowImageCropper] = useState(false);
  const [cropperType, setCropperType] = useState('system'); // system, login, background, tenant
  const [cropperAspectRatio, setCropperAspectRatio] = useState(1);
  const [cropperTitle, setCropperTitle] = useState(t('تعديل الصورة'));
  
  // Invoice settings for system
  const [invoiceSettings, setInvoiceSettings] = useState({
    system_name: '',
    system_name_ar: '',
    system_name_en: '',
    system_logo_url: '',
    thank_you_message: 'شكراً لزيارتكم',
    system_phone: '',
    system_phone2: '',
    system_email: '',
    system_website: '',
    footer_text: '',
    show_system_branding: true
  });

  // Owner settings
  const [ownerSettings, setOwnerSettings] = useState(null);
  const [newOwnerPassword, setNewOwnerPassword] = useState('');
  const [confirmOwnerPassword, setConfirmOwnerPassword] = useState('');
  const [newOwnerSecretKey, setNewOwnerSecretKey] = useState('');
  const [savingOwnerSettings, setSavingOwnerSettings] = useState(false);

  // إعدادات البريد الإلكتروني (SMTP)
  const [emailSettings, setEmailSettings] = useState({ smtp_host: 'mail.privateemail.com', smtp_port: 465, smtp_user: '', from_name: 'Maestro EGP', sender_email: '', recovery_emails: [], password_set: false, configured: false });
  const [emailPassword, setEmailPassword] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [testEmailAddr, setTestEmailAddr] = useState('');
  const [testingEmail, setTestingEmail] = useState(false);
  const [inboxMessages, setInboxMessages] = useState([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState(null);

  // Devices management state
  const [allDevices, setAllDevices] = useState([]);
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [devicesStats, setDevicesStats] = useState({
    totalDevices: 0,
    activeDevices: 0,
    totalMaxDevices: 0
  });
  const [showDevicesModal, setShowDevicesModal] = useState(false);
  const [selectedTenantForDevices, setSelectedTenantForDevices] = useState(null);

  // Login page settings
  const [loginPageSettings, setLoginPageSettings] = useState({
    enable_animation: true,
    transition_type: 'fade',
    transition_duration: 1.5,
    auto_change: true,
    logo_animation: 'pulse',
    backgrounds: [],
    login_logo_enabled: true,
    login_logo_url: '',
    accent_color: 'rgba(147, 51, 234, 0.5)'
  });
  
  // New tenant form
  const [newTenantForm, setNewTenantForm] = useState({
    name: '',
    slug: '',
    owner_name: '',
    owner_email: '',
    owner_phone: '',
    owner_password: '',
    subscription_type: 'trial',
    subscription_duration: 1,
    max_branches: 1,
    max_users: 5,
    is_demo: true,
    activity_type: 'restaurant',
    account_tier: 'trial',  // 'trial' | 'customer' | 'enterprise'
    max_projects: 1,
    max_branches_per_project: 1,
    max_users_per_branch: 5,
    max_admins_per_project: 1,
  });
  
  // Edit tenant form
  const [editTenantForm, setEditTenantForm] = useState({
    name: '',
    name_ar: '',
    name_en: '',
    owner_name: '',
    owner_email: '',
    owner_phone: '',
    subscription_type: 'trial',
    subscription_end: '',
    extend_months: 0,
    max_branches: 1,
    max_users: 5,
    send_welcome_email: false,
    temp_password: '',
    logo_url: ''
  });
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState('');
  
  // Tenant features
  const [showFeaturesModal, setShowFeaturesModal] = useState(false);
  const [tenantFeatures, setTenantFeatures] = useState({
    // الميزات الأساسية
    showPOS: true,
    showTables: true,
    showOrders: true,
    showExpenses: true,
    showInventory: true,
    showDelivery: true,
    showReports: true,
    showSettings: true,
    showHR: false,
    showWarehouse: false,
    showCallLogs: false,
    showCallCenter: false,
    showKitchen: false,
    showLoyalty: true,
    showCoupons: true,
    showRecipes: false,
    showReservations: true,
    showReviews: true,
    showSmartReports: true,
    showPurchasing: false,
    showBranchOrders: false,
    showCustomerMenu: true,
    // الميزات الجديدة
    showOwnerWallet: true,
    showExternalBranches: true,
    showComprehensiveReport: true,
    showCaptainsManagement: true,
    showExternalPurchasesReport: true,
    showPriceIncreaseReport: true,
    // خيارات الإعدادات
    settingsUsers: true,
    settingsCustomers: true,
    settingsBranches: true,
    settingsCategories: true,
    settingsProducts: true,
    settingsPrinters: true,
    settingsDeliveryCompanies: true,
    settingsCallCenter: true,
    settingsNotifications: true
  });
  const [featuresLoading, setFeaturesLoading] = useState(false);
  
  // Notifications states
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationSettings, setNotificationSettings] = useState({
    days_before_expiry: 15,
    email_notifications: false,
    push_notifications: true,
    notify_new_tenant: true,
    notify_tenant_status: true
  });
  const [showNotificationSettings, setShowNotificationSettings] = useState(false);
  const [expiringSubscriptions, setExpiringSubscriptions] = useState({ expiring_soon: [], already_expired: [] });
  
  // لوحة معلومات الاشتراكات
  const [subscriptionsDashboard, setSubscriptionsDashboard] = useState(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);

  // السجل الأمني (لمالك النظام الأعلى)
  const [securityLog, setSecurityLog] = useState(null);
  const [blockedIps, setBlockedIps] = useState([]);
  const [securityStatus, setSecurityStatus] = useState(null);
  const [waStatus, setWaStatus] = useState(null);
  const [waBusy, setWaBusy] = useState(false);
  const [waPairPhone, setWaPairPhone] = useState('');
  const [waPairCode, setWaPairCode] = useState('');
  const [waPairBusy, setWaPairBusy] = useState(false);
  const [readiness2fa, setReadiness2fa] = useState(null);
  const [toggling2fa, setToggling2fa] = useState(false);
  const [purging, setPurging] = useState(false);
  const [loadingSecurityLog, setLoadingSecurityLog] = useState(false);
  // 🛡️ إدارة IPs المحظورة (24h + دائم)
  const [ipBans, setIpBans] = useState({ permanent_bans: [], temporary_blocks: [] });
  const [loadingIpBans, setLoadingIpBans] = useState(false);

  // 📊 سجل تدقيق تقارير الورديات (SuperAdmin - بدون أرقام مالية - الخصوصية مكفولة)
  const [shiftReportsAudit, setShiftReportsAudit] = useState({ summary: { total: 0, delivered: 0, failed: 0 }, items: [], tenants: [] });
  const [loadingShiftReportsAudit, setLoadingShiftReportsAudit] = useState(false);
  const [shiftAuditFilters, setShiftAuditFilters] = useState({ tenant_id: '', status: '', date_from: '', date_to: '' });

  const fetchShiftReportsAudit = async () => {
    setLoadingShiftReportsAudit(true);
    try {
      const tok = localStorage.getItem('super_admin_token') || localStorage.getItem('token');
      const qs = new URLSearchParams();
      qs.set('limit', '200');
      if (shiftAuditFilters.tenant_id) qs.set('tenant_id', shiftAuditFilters.tenant_id);
      if (shiftAuditFilters.status) qs.set('status', shiftAuditFilters.status);
      if (shiftAuditFilters.date_from) qs.set('date_from', shiftAuditFilters.date_from);
      if (shiftAuditFilters.date_to) qs.set('date_to', shiftAuditFilters.date_to);
      const res = await axios.get(`${API}/super-admin/shift-reports-audit?${qs.toString()}`, { headers: { Authorization: `Bearer ${tok}` } });
      setShiftReportsAudit(res.data || { summary: { total: 0, delivered: 0, failed: 0 }, items: [], tenants: [] });
    } catch (e) {
      console.error('fetchShiftReportsAudit', e);
    } finally {
      setLoadingShiftReportsAudit(false);
    }
  };

  const exportShiftReportsAuditCsv = async () => {
    try {
      const tok = localStorage.getItem('super_admin_token') || localStorage.getItem('token');
      const qs = new URLSearchParams();
      if (shiftAuditFilters.tenant_id) qs.set('tenant_id', shiftAuditFilters.tenant_id);
      if (shiftAuditFilters.status) qs.set('status', shiftAuditFilters.status);
      if (shiftAuditFilters.date_from) qs.set('date_from', shiftAuditFilters.date_from);
      if (shiftAuditFilters.date_to) qs.set('date_to', shiftAuditFilters.date_to);
      const res = await axios.get(`${API}/super-admin/shift-reports-audit.csv?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${tok}` },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `shift_reports_audit_${new Date().toISOString().slice(0,10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.error('exportShiftReportsAuditCsv', e);
    }
  };
  
  const fetchIpBans = async () => {
    setLoadingIpBans(true);
    try {
      const tok = localStorage.getItem('super_admin_token') || localStorage.getItem('token');
      const res = await axios.get(`${API}/security/ip-bans`, { headers: { Authorization: `Bearer ${tok}` } });
      setIpBans(res.data || { permanent_bans: [], temporary_blocks: [] });
    } catch (e) {
      toast.error(t('فشل تحميل قائمة IPs'));
    } finally {
      setLoadingIpBans(false);
    }
  };
  
  const unbanIp = async (ip) => {
    if (!window.confirm(t('هل أنت متأكد من فك الحظر عن') + ` ${ip}؟`)) return;
    try {
      const tok = localStorage.getItem('super_admin_token') || localStorage.getItem('token');
      const res = await axios.post(`${API}/security/unban-ip`, { ip }, { headers: { Authorization: `Bearer ${tok}` } });
      toast.success(res.data?.message || t('تم فك الحظر'));
      fetchIpBans();
    } catch (e) {
      toast.error(getErrorMessage(e) || t('فشل فك الحظر'));
    }
  };
  
  // سجل رسائل الواتساب (المُرسَلة من النظام)
  const [waMessages, setWaMessages] = useState([]);
  const [waMessagesCounts, setWaMessagesCounts] = useState({ total: 0, sent: 0, failed: 0 });
  const [waMessagesLoading, setWaMessagesLoading] = useState(false);
  const [waMessagesFilter, setWaMessagesFilter] = useState({ status: '', purpose: '' });
  
  // أسعار الاشتراكات
  const [showPricesModal, setShowPricesModal] = useState(false);
  const [subscriptionPrices, setSubscriptionPrices] = useState({
    gold: 50,
    silver: 30,
    bronze: 15
  });
  const [savingPrices, setSavingPrices] = useState(false);
  
  // Currency Conversion States - حالات تحويل العملات
  const [currencySettings, setCurrencySettings] = useState({
    preferred_currency: 'USD',
    use_live_rates: false,
    custom_rates: {}
  });
  const [salesSummary, setSalesSummary] = useState(null);
  const [loadingSalesSummary, setLoadingSalesSummary] = useState(false);
  const [liveRates, setLiveRates] = useState(null);
  const [loadingLiveRates, setLoadingLiveRates] = useState(false);
  const [showCurrencySettingsModal, setShowCurrencySettingsModal] = useState(false);
  const [savingCurrencySettings, setSavingCurrencySettings] = useState(false);
  
  const [newPassword, setNewPassword] = useState('');
  const [copiedCredentials, setCopiedCredentials] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  
  // Background settings states
  const [backgroundSettings, setBackgroundSettings] = useState({
    backgrounds: [],
    animation_enabled: true,
    transition_type: 'fade',
    transition_duration: 1.5,
    auto_play: true,
    show_logo: true,
    logo_url: '',
    logo_animation: 'pulse',
    overlay_color: 'rgba(0,0,0,0.5)',
    text_color: '#ffffff'
  });
  const [showAddBackground, setShowAddBackground] = useState(false);
  const [newBackgroundUrl, setNewBackgroundUrl] = useState('');
  const [newBackgroundTitle, setNewBackgroundTitle] = useState('');
  const [newBackgroundAnimation, setNewBackgroundAnimation] = useState('fade');
  const [backgroundsLoading, setBackgroundsLoading] = useState(false);
  const [backgroundUploadMode, setBackgroundUploadMode] = useState('url'); // 'url' or 'device'
  const [selectedBackgroundFile, setSelectedBackgroundFile] = useState(null);
  const [backgroundPreviewUrl, setBackgroundPreviewUrl] = useState('');
  
  // Login Logo States
  const [loginLogoFile, setLoginLogoFile] = useState(null);
  const [loginLogoPreview, setLoginLogoPreview] = useState('');
  const [loginLogoUploading, setLoginLogoUploading] = useState(false);
  const [loginLogoMode, setLoginLogoMode] = useState('url'); // 'url' or 'upload'
  
  // System Branding State
  const [systemBranding, setSystemBranding] = useState({
    name: 'Maestro',
    name_ar: 'Maestro',
    name_en: 'Maestro',
    logo_url: null
  });
  const [brandingLoading, setBrandingLoading] = useState(false);

  // للتعامل مع معاينة الملف المرفوع
  const handleBackgroundFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedBackgroundFile(file);
      const url = URL.createObjectURL(file);
      setBackgroundPreviewUrl(url);
    }
  };

  // ==================== All Functions Definitions ====================
  
  const verifyToken = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.get(`${API}/auth/me`, { headers });
      if (res.data.role === 'super_admin') {
        setUser(res.data);
        setIsAuthenticated(true);
      } else {
        console.log('Not super admin, logging out');
        logout();
      }
    } catch (error) {
      console.error('Token verification failed:', error);
      logout();
    } finally {
      setVerifyingToken(false);
    }
  };
  
  // ==================== Fetch Functions ====================
  
  const fetchData = async () => {
    try {
      console.log('Fetching data...');
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const [tenantsRes, statsRes] = await Promise.all([
        axios.get(`${API}/super-admin/tenants`, { headers }),
        axios.get(`${API}/super-admin/stats`, { headers })
      ]);
      console.log('Tenants:', tenantsRes.data);
      setTenants(tenantsRes.data);
      setStats(statsRes.data);
    } catch (error) {
      console.error('Failed to fetch data:', error);
      toast.error(t('فشل في جلب البيانات'));
    }
  };

  const fetchLiveStats = async (tenantId) => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.get(`${API}/super-admin/tenants/${tenantId}/live-stats`, { headers });
      setLiveStats(res.data);
    } catch (error) {
      console.error('Failed to fetch live stats:', error);
    }
  };

  // Fetch all devices for all tenants
  const fetchAllDevices = async () => {
    setLoadingDevices(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      // جلب الأجهزة لكل عميل
      const devicesPromises = tenants.map(tenant => 
        axios.get(`${API}/super-admin/tenants/${tenant.id}/devices`, { headers })
          .then(res => ({ 
            tenantId: tenant.id, 
            tenantName: tenant.name || tenant.name_ar || tenant.slug,
            ...res.data 
          }))
          .catch(() => ({ 
            tenantId: tenant.id, 
            tenantName: tenant.name || tenant.name_ar || tenant.slug,
            devices: [], 
            count: 0, 
            max_devices: 5 
          }))
      );
      
      const allDevicesData = await Promise.all(devicesPromises);
      
      // تجميع كل الأجهزة
      const devices = [];
      let totalDevices = 0;
      let activeDevices = 0;
      let totalMaxDevices = 0;
      
      allDevicesData.forEach(data => {
        totalMaxDevices += data.max_devices || 5;
        if (data.devices && data.devices.length > 0) {
          data.devices.forEach(device => {
            devices.push({
              ...device,
              tenantName: data.tenantName
            });
            totalDevices++;
            if (device.is_active) activeDevices++;
          });
        }
      });
      
      setAllDevices(devices);
      setDevicesStats({
        totalDevices,
        activeDevices,
        totalMaxDevices
      });
      
      // تحديث عدد الأجهزة في قائمة العملاء
      setTenants(prev => prev.map(tenant => {
        const tenantData = allDevicesData.find(d => d.tenantId === tenant.id);
        return {
          ...tenant,
          devices_count: tenantData?.count || 0,
          max_devices: tenantData?.max_devices || tenant.max_devices || 5
        };
      }));
      
    } catch (error) {
      console.error('Failed to fetch devices:', error);
      toast.error(t('فشل في جلب بيانات الأجهزة'));
    } finally {
      setLoadingDevices(false);
    }
  };

  // Update max devices for a tenant
  const updateMaxDevices = async (tenantId, newMax) => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.put(`${API}/super-admin/tenants/${tenantId}/max-devices`, { max_devices: newMax }, { headers });
      
      // تحديث البيانات محلياً
      setTenants(prev => prev.map(t => 
        t.id === tenantId ? { ...t, max_devices: newMax } : t
      ));
      
      if (tenantDetails && selectedTenant?.id === tenantId) {
        setTenantDetails(prev => ({
          ...prev,
          tenant: { ...prev.tenant, max_devices: newMax }
        }));
      }
      
      toast.success(t('تم تحديث الحد الأقصى للأجهزة'));
    } catch (error) {
      toast.error(t('فشل تحديث الحد الأقصى'));
    }
  };

  // Deactivate a device
  const deactivateDevice = async (tenantId, deviceId) => {
    if (!confirm(t('هل تريد إلغاء ترخيص هذا الجهاز؟'))) return;
    
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.delete(`${API}/super-admin/tenants/${tenantId}/devices/${deviceId}`, { headers });
      
      // تحديث البيانات محلياً
      setAllDevices(prev => prev.filter(d => d.device_id !== deviceId));
      setDevicesStats(prev => ({
        ...prev,
        totalDevices: prev.totalDevices - 1,
        activeDevices: prev.activeDevices - 1
      }));
      
      // تحديث عدد أجهزة العميل
      setTenants(prev => prev.map(t => 
        t.id === tenantId ? { ...t, devices_count: (t.devices_count || 1) - 1 } : t
      ));
      
      if (tenantDetails && selectedTenant?.id === tenantId) {
        setTenantDetails(prev => ({
          ...prev,
          devices: prev.devices?.filter(d => d.device_id !== deviceId) || []
        }));
      }
      
      toast.success(t('تم إلغاء ترخيص الجهاز'));
    } catch (error) {
      toast.error(t('فشل إلغاء ترخيص الجهاز'));
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const deviceId = localStorage.getItem('device_id') || (crypto?.randomUUID?.() || Math.random().toString(36).slice(2));
      localStorage.setItem('device_id', deviceId);
      const res = await axios.post(`${API}/super-admin/login`, {
        email: loginForm.email,
        password: loginForm.password,
        secret_key: loginForm.secret_key,
        device_id: deviceId,
      });
      
      // ✅ التحقق الثنائي مطلوب — لا نُعلن نجاح الدخول، بل نُظهر شاشة إدخال رمز التحقق
      if (res.data?.requires_2fa) {
        setOtpChallenge({
          verification_id: res.data.verification_id,
          channel: res.data.channel,
          destination_masked: res.data.destination_masked,
        });
        setOtpCode('');
        toast.info(t('تم إرسال رمز التحقق إلى ') + (res.data.destination_masked || t('بريدك المسجّل')));
        return; // لا نضبط isAuthenticated هنا
      }
      
      // ✅ حالة عدم وجود 2FA (يجب أن يوجد token)
      if (!res.data?.token) {
        toast.error(t('استجابة غير متوقعة من الخادم'));
        return;
      }
      localStorage.setItem('super_admin_token', res.data.token);
      axios.defaults.headers.common['Authorization'] = `Bearer ${res.data.token}`;
      setToken(res.data.token);
      setUser(res.data.user);
      setIsAuthenticated(true);
      toast.success(t('تم تسجيل الدخول بنجاح'));
    } catch (error) {
      toast.error(getErrorMessage(error) || t('فشل تسجيل الدخول'));
    } finally {
      setLoading(false);
    }
  };
  
  // ✅ التحقق من رمز OTP وإصدار توكن السوبر أدمن
  const verifyOtpAndLogin = async (e) => {
    e.preventDefault();
    if (!otpChallenge?.verification_id) return;
    if (!otpCode || otpCode.trim().length < 4) {
      toast.error(t('أدخل رمز التحقق'));
      return;
    }
    setVerifyingOtp(true);
    try {
      const res = await axios.post(`${API}/auth/login/verify-2fa`, {
        verification_id: otpChallenge.verification_id,
        code: otpCode.trim(),
      });
      if (!res.data?.token) {
        toast.error(t('فشل التحقق — لم يتم إصدار توكن'));
        return;
      }
      localStorage.setItem('super_admin_token', res.data.token);
      axios.defaults.headers.common['Authorization'] = `Bearer ${res.data.token}`;
      setToken(res.data.token);
      setUser(res.data.user);
      setIsAuthenticated(true);
      setOtpChallenge(null);
      setOtpCode('');
      toast.success(t('تم تسجيل الدخول بنجاح'));
    } catch (error) {
      toast.error(getErrorMessage(error) || t('رمز التحقق غير صحيح'));
    } finally {
      setVerifyingOtp(false);
    }
  };
  
  const resendOtp = async () => {
    if (!otpChallenge?.verification_id) return;
    setOtpResending(true);
    try {
      await axios.post(`${API}/auth/2fa/resend`, {
        verification_id: otpChallenge.verification_id,
      });
      toast.success(t('تم إعادة إرسال الرمز'));
    } catch (error) {
      toast.error(getErrorMessage(error) || t('فشل إعادة الإرسال'));
    } finally {
      setOtpResending(false);
    }
  };
  
  const cancelOtp = () => {
    setOtpChallenge(null);
    setOtpCode('');
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const res = await axios.post(`${API}/super-admin/register`, {
        email: registerForm.email,
        password: registerForm.password,
        full_name: registerForm.full_name,
        secret_key: registerForm.secret_key
      });
      
      localStorage.setItem('super_admin_token', res.data.token);
      axios.defaults.headers.common['Authorization'] = `Bearer ${res.data.token}`;
      setToken(res.data.token);
      setUser(res.data.user);
      setIsAuthenticated(true);
      toast.success(t('تم إنشاء الحساب بنجاح'));
    } catch (error) {
      toast.error(getErrorMessage(error) || t('فشل إنشاء الحساب'));
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('super_admin_token');
    localStorage.removeItem('super_admin_user');
    delete axios.defaults.headers.common['Authorization'];
    setToken(null);
    setUser(null);
    setIsAuthenticated(false);
    // ✅ إعادة توجيه المستخدم إلى صفحة تسجيل الدخول الرئيسية بعد الخروج
    try { navigate('/login', { replace: true }); } catch (_) { window.location.href = '/login'; }
  };

  // ==================== دوال الإشعارات ====================
  
  const fetchNotifications = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.get(`${API}/super-admin/notifications`, { headers });
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unread_count || 0);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  const fetchNotificationSettings = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.get(`${API}/super-admin/notification-settings`, { headers });
      setNotificationSettings(res.data);
    } catch (error) {
      console.error('Error fetching notification settings:', error);
    }
  };

  const saveNotificationSettings = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.put(`${API}/super-admin/notification-settings`, notificationSettings, { headers });
      toast.success(t('تم حفظ إعدادات الإشعارات'));
      setShowNotificationSettings(false);
    } catch (error) {
      toast.error(t('فشل في حفظ الإعدادات'));
    }
  };

  const fetchExpiringSubscriptions = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.get(`${API}/super-admin/expiring-subscriptions`, { headers });
      setExpiringSubscriptions(res.data);
    } catch (error) {
      console.error('Error fetching expiring subscriptions:', error);
    }
  };

  const markNotificationAsRead = async (notificationId) => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.put(`${API}/super-admin/notifications/${notificationId}/read`, null, { headers });
      fetchNotifications();
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllNotificationsAsRead = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.put(`${API}/super-admin/notifications/read-all`, null, { headers });
      fetchNotifications();
      toast.success(t('تم تعليم جميع الإشعارات كمقروءة'));
    } catch (error) {
      toast.error(t('فشل في تعليم الإشعارات'));
    }
  };

  const deleteNotification = async (notificationId) => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.delete(`${API}/super-admin/notifications/${notificationId}`, { headers });
      fetchNotifications();
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  };

  const clearAllNotifications = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.delete(`${API}/super-admin/notifications`, { headers });
      fetchNotifications();
      toast.success(t('تم حذف جميع الإشعارات'));
    } catch (error) {
      toast.error(t('فشل في حذف الإشعارات'));
    }
  };

  // تفعيل/تعطيل العميل مع إشعار
  const toggleTenantStatus = async (tenant) => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      if (tenant.is_active) {
        await axios.put(`${API}/super-admin/tenants/${tenant.id}/deactivate`, null, { headers });
        toast.success(t('تم تعطيل العميل'));
      } else {
        await axios.put(`${API}/super-admin/tenants/${tenant.id}/reactivate`, null, { headers });
        toast.success(t('تم تفعيل العميل'));
      }
      fetchData();
      fetchNotifications();
      fetchSubscriptionsDashboard();
    } catch (error) {
      toast.error(getErrorMessage(error) || t('حدث خطأ'));
    }
  };

  // جلب لوحة معلومات الاشتراكات
  const fetchSubscriptionsDashboard = async () => {
    setLoadingDashboard(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.get(`${API}/super-admin/subscriptions-dashboard`, { headers });
      setSubscriptionsDashboard(res.data);
      
      // تحديث الأسعار من البيانات
      if (res.data.subscription_prices) {
        setSubscriptionPrices({
          basic: res.data.subscription_prices.basic?.monthly || 25,
          premium: res.data.subscription_prices.premium?.monthly || 50
        });
      }
    } catch (error) {
      console.error('Error fetching subscriptions dashboard:', error);
    } finally {
      setLoadingDashboard(false);
    }
  };

  // جلب السجل الأمني (مالك النظام الأعلى فقط)
  const fetchSecurityLog = async () => {
    setLoadingSecurityLog(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.get(`${API}/super-admin/security-log?limit=100`, { headers });
      setSecurityLog(res.data);
      try {
        const b = await axios.get(`${API}/super-admin/blocked-ips`, { headers });
        setBlockedIps(b.data.blocked || []);
      } catch (e) { /* ignore */ }
      try {
        const st = await axios.get(`${API}/super-admin/security-status`, { headers });
        setSecurityStatus(st.data);
      } catch (e) { /* ignore */ }
      try {
        const rd = await axios.get(`${API}/super-admin/2fa-readiness`, { headers });
        setReadiness2fa(rd.data);
      } catch (e) { /* ignore */ }
      fetchWaStatus();
      fetchWaMessages();  // 📱 جلب سجل رسائل الواتساب المُرسَلة
    } catch (error) {
      console.error('Error fetching security log:', error);
    } finally {
      setLoadingSecurityLog(false);
    }
  };

  const fetchWaStatus = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const r = await axios.get(`${API}/super-admin/whatsapp/status`, { headers: { Authorization: `Bearer ${token}` } });
      setWaStatus(r.data);
    } catch (e) { /* ignore */ }
  };

  // جلب سجل رسائل الواتساب المُرسَلة
  const fetchWaMessages = async () => {
    setWaMessagesLoading(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      const params = new URLSearchParams({ limit: '50' });
      if (waMessagesFilter.status) params.append('status', waMessagesFilter.status);
      if (waMessagesFilter.purpose) params.append('purpose', waMessagesFilter.purpose);
      const r = await axios.get(`${API}/super-admin/whatsapp/messages?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setWaMessages(r.data?.messages || []);
      setWaMessagesCounts(r.data?.counts || { total: 0, sent: 0, failed: 0 });
    } catch (e) { toast.error(t('تعذّر جلب سجل رسائل الواتساب')); }
    finally { setWaMessagesLoading(false); }
  };

  const handleWaLogout = async () => {
    if (!window.confirm(t('فك ربط الواتساب؟ ستحتاج مسح رمز QR جديد لإعادة الربط.'))) return;
    setWaBusy(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      await axios.post(`${API}/super-admin/whatsapp/logout`, {}, { headers: { Authorization: `Bearer ${token}` } });
      toast.success(t('تم فك الربط'));
      setTimeout(fetchWaStatus, 2000);
    } catch (e) { toast.error(t('فشل فك الربط')); }
    finally { setWaBusy(false); }
  };

  // إعادة توليد رمز QR بشكل فوري (مسح الجلسة الحالية غير المكتملة وبدء جلسة جديدة)
  const handleWaRegenerate = async () => {
    setWaBusy(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      await axios.post(`${API}/super-admin/whatsapp/logout`, {}, { headers: { Authorization: `Bearer ${token}` } });
      toast.success(t('جارٍ توليد رمز جديد...'));
      // انتظار قصير لتوليد الرمز الجديد ثم تحديث
      setTimeout(fetchWaStatus, 2500);
      setTimeout(fetchWaStatus, 5000);
    } catch (e) { toast.error(t('تعذّر إعادة التوليد')); }
    finally { setTimeout(() => setWaBusy(false), 2500); }
  };

  const handleWaTest = async () => {
    const phone = window.prompt(t('أدخل رقم هاتف لإرسال رسالة تجربة (مثال 07701234567):'));
    if (!phone) return;
    setWaBusy(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      const r = await axios.post(`${API}/super-admin/whatsapp/test`, { phone }, { headers: { Authorization: `Bearer ${token}` } });
      if (r.data.success) toast.success(t('تم إرسال رسالة التجربة بنجاح ✅'));
      else toast.error(`${t('فشل الإرسال')}: ${r.data.error || ''}`);
    } catch (e) { toast.error(t('فشل إرسال التجربة')); }
    finally { setWaBusy(false); }
  };

  const handleWaPair = async () => {
    const phone = (waPairPhone || '').trim();
    if (!phone) { toast.error(t('أدخل رقم هاتفك أولاً')); return; }
    setWaPairBusy(true);
    setWaPairCode('');
    try {
      const token = localStorage.getItem('super_admin_token');
      // force=true يُصفّر الجلسة السابقة → يسمح بربط أي رقم جديد كل مرة (بلا تقييد)
      const r = await axios.post(`${API}/super-admin/whatsapp/pair`, { phone, force: true }, { headers: { Authorization: `Bearer ${token}` } });
      if (r.data.ok && r.data.code) {
        setWaPairCode(r.data.code);
        toast.success(t('تم توليد رمز الربط ✅ أدخله في واتساب'));
      } else {
        toast.error(`${t('تعذّر توليد الرمز')}: ${r.data.error || ''}`);
      }
    } catch (e) { toast.error(t('فشل توليد رمز الربط')); }
    finally { setWaPairBusy(false); }
  };

  const handleWaReset = async () => {
    if (!window.confirm(t('سيتم تصفير جلسة الواتساب الحالية لتتمكن من ربط رقم جديد. متابعة؟'))) return;
    setWaBusy(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      await axios.post(`${API}/super-admin/whatsapp/reset`, {}, { headers: { Authorization: `Bearer ${token}` } });
      toast.success(t('تم تصفير الجلسة — أدخل الرقم الجديد وأنشئ رمز الربط'));
      // اعطِ الخدمة وقتاً للتشغيل من جديد ثم تحديث الحالة
      setTimeout(() => { fetchWaStatus(); }, 4000);
    } catch (_) {
      toast.error(t('فشل التصفير'));
    } finally { setWaBusy(false); }
  };

  // تحديث حالة الواتساب تلقائياً كل 6 ثوانٍ أثناء انتظار الربط
  useEffect(() => {
    if (!waStatus || waStatus.connected) return;
    const id = setInterval(() => { fetchWaStatus(); }, 6000);
    return () => clearInterval(id);
  }, [waStatus]);

  const handleToggle2FA = async (enable) => {
    if (enable) {
      const drvNoPhone = readiness2fa?.drivers_without_phone?.length || 0;
      const usrNoContact = readiness2fa?.users_without_any_contact?.length || 0;
      let warn = t('سيتم تفعيل التحقق الإلزامي وإخراج جميع المستخدمين والسائقين فوراً لإجبارهم على التحقق من جديد. متابعة؟');
      if (drvNoPhone > 0 || usrNoContact > 0) {
        warn = `⚠️ ${t('تنبيه')}: ${drvNoPhone} ${t('سائق بدون رقم هاتف')} و${usrNoContact} ${t('مستخدم بدون بيانات اتصال')} — لن يتمكنوا من استلام الرمز. أكمل التفعيل؟`;
      }
      if (!window.confirm(warn)) return;
    } else {
      if (!window.confirm(t('إيقاف التحقق الإلزامي؟'))) return;
    }
    setToggling2fa(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.post(`${API}/super-admin/security-2fa-toggle`, { enabled: enable }, { headers });
      if (enable) {
        toast.success(`${t('تم تفعيل التحقق الإلزامي')} — ${t('تم إخراج')} ${(res.data.devices_revoked || 0)} ${t('جهاز')}. ${t('سيُطلب منك تسجيل الدخول والتحقق الآن')}`);
        setTimeout(() => {
          localStorage.removeItem('super_admin_token');
          localStorage.removeItem('super_admin_user');
          window.location.href = '/login';
        }, 2500);
      } else {
        toast.success(t('تم إيقاف التحقق الإلزامي'));
        fetchSecurityLog();
      }
    } catch (error) {
      toast.error(getErrorMessage(error) || t('فشل تغيير حالة التحقق'));
    } finally {
      setToggling2fa(false);
    }
  };

  const handlePurgeDummyData = async () => {
    if (!window.confirm(t('سيتم حذف بيانات الاختبار الوهمية (سائقون/موظفون/زبائن/موردون تجريبيون). البيانات الحقيقية لن تتأثر. متابعة؟'))) return;
    setPurging(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.post(`${API}/super-admin/purge-dummy-data`, { dry_run: false }, { headers });
      const d = res.data.deleted || {};
      const total = (d.drivers || 0) + (d.employees || 0) + (d.customers || 0) + (d.suppliers || 0);
      if (total === 0) {
        toast.info(t('لا توجد بيانات وهمية للحذف'));
      } else {
        const names = [];
        Object.values(res.data.found || {}).forEach((arr) => (arr || []).forEach((x) => x.name && names.push(x.name)));
        toast.success(`${t('تم حذف')} ${total} ${t('سجلاً وهمياً')}: ${names.slice(0, 8).join('، ')}${names.length > 8 ? '…' : ''}`);
      }
    } catch (error) {
      toast.error(getErrorMessage(error) || t('فشل حذف البيانات الوهمية'));
    } finally {
      setPurging(false);
    }
  };

  const handleBlockIp = async (ip) => {
    if (!ip) return;
    if (!window.confirm(t('هل تريد حظر هذا العنوان نهائياً؟') + `\n${ip}`)) return;
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.post(`${API}/super-admin/block-ip`, { ip, reason: t('حظر يدوي من السجل الأمني') }, { headers });
      toast.success(t('تم حظر العنوان') + ` ${ip}`);
      fetchSecurityLog();
    } catch (error) {
      toast.error(getErrorMessage(error) || t('فشل حظر العنوان'));
    }
  };

  const handleUnblockIp = async (ip) => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.post(`${API}/super-admin/unblock-ip`, { ip }, { headers });
      toast.success(t('تم إلغاء الحظر') + ` ${ip}`);
      fetchSecurityLog();
    } catch (error) {
      toast.error(getErrorMessage(error) || t('فشل إلغاء الحظر'));
    }
  };


  // حفظ أسعار الاشتراكات
  const saveSubscriptionPrices = async () => {
    setSavingPrices(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.put(`${API}/super-admin/subscription-prices`, subscriptionPrices, { headers });
      toast.success(t('تم حفظ أسعار الاشتراكات'));
      setShowPricesModal(false);
      fetchSubscriptionsDashboard();
    } catch (error) {
      toast.error(t('فشل في حفظ الأسعار'));
    } finally {
      setSavingPrices(false);
    }
  };

  // جلب أسعار الاشتراكات المحفوظة
  const fetchSubscriptionPrices = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.get(`${API}/super-admin/subscription-prices`, { headers });
      if (res.data?.prices) {
        setSubscriptionPrices({
          bronze: res.data.prices.bronze?.monthly || 15,
          silver: res.data.prices.silver?.monthly || 30,
          gold: res.data.prices.gold?.monthly || 50
        });
      }
    } catch (error) {
      console.error('Error fetching subscription prices:', error);
    }
  };

  // ==================== Currency Functions ====================
  
  // جلب إعدادات العملة للمالك
  const fetchCurrencySettings = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.get(`${API}/super-admin/currency-settings`, { headers });
      setCurrencySettings(res.data);
    } catch (error) {
      console.error('Error fetching currency settings:', error);
    }
  };

  // جلب ملخص المبيعات مع تحويل العملة
  const fetchSalesSummary = async (displayCurrency = currencySettings.preferred_currency) => {
    setLoadingSalesSummary(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.get(`${API}/super-admin/sales-summary`, {
        params: { display_currency: displayCurrency },
        headers
      });
      setSalesSummary(res.data);
    } catch (error) {
      console.error('Error fetching sales summary:', error);
      toast.error(t('فشل في جلب ملخص المبيعات'));
    } finally {
      setLoadingSalesSummary(false);
    }
  };

  // جلب أسعار الصرف الحية
  const fetchLiveRates = async () => {
    setLoadingLiveRates(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.get(`${API}/super-admin/live-exchange-rates`, { headers });
      setLiveRates(res.data);
      if (res.data.success) {
        toast.success(t('تم جلب أسعار الصرف الحية'));
      } else {
        toast.info(res.data.message || t('يتم استخدام الأسعار الثابتة'));
      }
    } catch (error) {
      console.error('Error fetching live rates:', error);
      toast.error(t('فشل في جلب أسعار الصرف'));
    } finally {
      setLoadingLiveRates(false);
    }
  };

  // حفظ إعدادات العملة
  const saveCurrencySettings = async () => {
    setSavingCurrencySettings(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.put(`${API}/super-admin/currency-settings`, currencySettings, { headers });
      toast.success(t('تم حفظ إعدادات العملة'));
      setShowCurrencySettingsModal(false);
      fetchSalesSummary(currencySettings.preferred_currency);
    } catch (error) {
      toast.error(t('فشل في حفظ إعدادات العملة'));
    } finally {
      setSavingCurrencySettings(false);
    }
  };

  // تحديث سعر صرف مخصص
  const updateCustomRate = async (fromCurrency, toCurrency, rate) => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.put(`${API}/super-admin/custom-exchange-rate`, null, {
        params: { from_currency: fromCurrency, to_currency: toCurrency, rate },
        headers
      });
      toast.success(t('تم تحديث سعر صرف') + ` ${fromCurrency}`);
      fetchCurrencySettings();
    } catch (error) {
      toast.error(t('فشل في تحديث سعر الصرف'));
    }
  };

  // ==================== End Currency Functions ====================

  const createTenant = async () => {
    setLoading(true);
    
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.post(`${API}/super-admin/tenants`, {
        ...newTenantForm,
        is_demo: newTenantForm.is_demo
      }, { headers });
      toast.success(t('تم إنشاء العميل بنجاح'));
      
      setCopiedCredentials(res.data.admin_credentials);
      fetchData();
      fetchNotifications();
      setShowNewTenant(false);
      
      setNewTenantForm({
        name: '',
        slug: '',
        owner_name: '',
        owner_email: '',
        owner_phone: '',
        owner_password: '',
        subscription_type: 'trial',
        subscription_duration: 1,
        max_branches: 1,
        max_users: 5,
        is_demo: true,
        activity_type: 'restaurant',
        account_tier: 'trial',
        max_projects: 1,
        max_branches_per_project: 1,
        max_users_per_branch: 5,
        max_admins_per_project: 1,
      });
    } catch (error) {
      console.error('Create tenant error:', error);
      toast.error(getErrorMessage(error) || t('فشل إنشاء العميل'));
    } finally {
      setLoading(false);
    }
  };

  const viewTenantDetails = async (tenant) => {
    setSelectedTenant(tenant);
    setShowTenantDetails(true);
    
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.get(`${API}/super-admin/tenants/${tenant.id}`, { headers });
      setTenantDetails(res.data);
    } catch (error) {
      toast.error(t('فشل في جلب التفاصيل'));
    }
  };

  const openLiveView = async (tenant) => {
    setSelectedTenant(tenant);
    setShowLiveView(true);
    await fetchLiveStats(tenant.id);
  };

  const impersonateTenant = async (tenant) => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.post(`${API}/super-admin/impersonate/${tenant.id}`, null, { headers });
      
      toast.success(t('جاري الدخول كـ') + ` ${tenant.name}...`);
      
      // ====================================================
      // حل مشكلة تداخل الجلسات:
      // نستخدم localStorage مع مفتاح خاص بالـ impersonation
      // ثم نفتح نافذة جديدة تقرأ هذه البيانات
      // ====================================================
      
      // حفظ بيانات الـ impersonation
      const impersonationData = {
        token: res.data.token,
        user: res.data.user,
        tenant: res.data.tenant,
        original_super_admin_token: token,
        impersonated: true,
        timestamp: Date.now()
      };
      
      // حفظ في localStorage بمفتاح خاص (سيتم مسحه بعد القراءة)
      localStorage.setItem('pending_impersonation', JSON.stringify(impersonationData));
      
      // فتح في نافذة جديدة
      const impersonationUrl = `${window.location.origin}/?impersonate=true`;
      const newWindow = window.open(impersonationUrl, '_blank');
      
      if (!newWindow) {
        // إذا تم حظر النوافذ المنبثقة، نفتح في نفس النافذة
        toast.warning(t('جاري التحويل...'));
        // حفظ token المالك للعودة لاحقاً
        localStorage.setItem('original_super_admin_token', token);
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('cached_user', JSON.stringify(res.data.user));
        localStorage.setItem('impersonated', 'true');
        localStorage.setItem('impersonated_tenant', JSON.stringify(res.data.tenant));
        // مسح بيانات الفروع القديمة لإجبار إعادة التحميل
        localStorage.removeItem('branches');
        sessionStorage.removeItem('branches_loaded');
        setTimeout(() => {
          window.location.href = '/';
        }, 500);
      }
    } catch (error) {
      console.error('Impersonate error:', error);
      toast.error(getErrorMessage(error) || t('فشل الدخول كعميل'));
    }
  };

  const deleteTenant = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      if (!token) {
        toast.error(t('يرجى تسجيل الدخول مرة أخرى'));
        return;
      }
      const headers = { Authorization: `Bearer ${token}` };
      await axios.delete(`${API}/super-admin/tenants/${selectedTenant.id}?permanent=true`, { headers });
      toast.success(t('تم حذف العميل نهائياً'));
      setShowDeleteConfirm(false);
      setSelectedTenant(null);
      fetchData();
    } catch (error) {
      console.error('Delete tenant error:', error);
      toast.error(getErrorMessage(error) || t('فشل في حذف العميل'));
    }
  };

  const resetPassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      toast.error(t('كلمة المرور يجب أن تكون 6 أحرف على الأقل'));
      return;
    }
    
    try {
      await axios.post(`${API}/super-admin/tenants/${selectedTenant.id}/reset-password`, null, {
        params: { new_password: newPassword }
      });
      toast.success(t('تم إعادة تعيين كلمة المرور'));
      setShowResetPassword(false);
      setNewPassword('');
    } catch (error) {
      toast.error(t('فشل في إعادة تعيين كلمة المرور'));
    }
  };

  const resetTenantSales = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.post(`${API}/super-admin/tenants/${selectedTenant.id}/reset-sales?confirm=true`, null, { headers });
      toast.success(t('تم تصفير المبيعات بنجاح'));
      setShowResetSalesConfirm(false);
      setSelectedTenant(null);
      fetchData();
    } catch (error) {
      console.error('Reset sales error:', error);
      toast.error(getErrorMessage(error) || t('فشل في تصفير المبيعات'));
    }
  };

  // === تصفير فرع محدد لعميل ===
  const fetchTenantBranches = async (tenantId) => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.get(`${API}/super-admin/tenants/${tenantId}`, { headers });
      const allBranches = res.data?.branches || [];
      // استبعاد الأقسام (مطبخ مركزي/مخزن/مشتريات) — فقط الفروع الحقيقية
      const branches = allBranches.filter(b => !b.branch_type || b.branch_type === 'branch');
      setTenantBranches(branches);
    } catch (error) {
      console.error('Fetch tenant branches error:', error);
      setTenantBranches([]);
    }
  };

  const resetBranchSales = async (tenantId, branchId, branchName) => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.post(
        `${API}/super-admin/tenants/${tenantId}/branches/${branchId}/reset-sales?confirm=true`,
        null,
        { headers }
      );
      const d = res.data || {};
      const det = d.details || {};
      toast.success(
        `${t('تم تصفير فرع')} "${branchName}": ${d.total_deleted || 0} ${t('سجل')}\n` +
        `طلبات: ${det.orders || 0} | ورديات: ${det.shifts || 0} | إغلاقات: ${(det.cash_register_closings||0)+(det.cash_register_closes||0)} | مصاريف: ${det.expenses || 0} | مرتجعات: ${det.refunds || 0}`,
        { duration: 8000 }
      );
      // إعادة جلب الفروع بعد التصفير
      await fetchTenantBranches(tenantId);
    } catch (error) {
      console.error('Reset branch sales error:', error);
      toast.error(getErrorMessage(error) || t('فشل في تصفير الفرع'));
    }
  };

  const resetTenantInventory = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.post(`${API}/super-admin/tenants/${selectedTenant.id}/reset-inventory?confirm=true&delete_all=true`, null, { headers });
      toast.success(t('تم تصفير بيانات المخزون بنجاح'));
      setShowResetInventoryConfirm(false);
      setSelectedTenant(null);
      fetchData();
    } catch (error) {
      toast.error(t('فشل في تصفير المخزون') + ': ' + (getErrorMessage(error) || error.message));
    }
  };

  const resetTenantHR = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.post(`${API}/super-admin/tenants/${selectedTenant.id}/reset-hr?confirm=true`, null, { headers });
      const counts = res.data?.reset_counts || {};
      const total = Object.values(counts).reduce((s, v) => s + v, 0);
      
      // حذف الموظفين من جهاز البصمة (ما عدا الأدمن uid=1)
      const biometricUids = res.data?.biometric_uids_to_delete || [];
      if (biometricUids.length > 0) {
        try {
          const AGENT_URL = 'http://localhost:9999';
          const agentCheck = await localAgent.get(`/status`, { timeout: 3000 }).catch(() => null);
          if (agentCheck?.data?.status === 'running') {
            // جلب أجهزة البصمة المتاحة
            const devicesRes = await axios.get(`${API}/biometric/devices`, { headers }).catch(() => null);
            const devices = devicesRes?.data || [];
            let deletedFromDevice = 0;
            for (const device of devices) {
              for (const emp of biometricUids) {
                // لا تحذف الأدمن (uid=1) أو المدير (privilege > 0)
                if (emp.uid === 1) continue;
                try {
                  await localAgent.post(`/zk-delete-user`, {
                    ip: device.ip_address,
                    port: device.port || 4370,
                    timeout: 5000,
                    uid: emp.uid
                  }, { timeout: 10000 });
                  deletedFromDevice++;
                } catch {}
                await new Promise(r => setTimeout(r, 300));
              }
            }
            if (deletedFromDevice > 0) {
              toast.success(t('تم حذف') + ` ${deletedFromDevice} ` + t('موظف من جهاز البصمة'));
            }
          }
        } catch (biometricErr) {
          console.warn('Biometric cleanup failed:', biometricErr);
        }
      }
      
      toast.success(t('تم تصفير الموارد البشرية بنجاح') + ` (${total} سجل)`);
      setShowResetHRConfirm(false);
      setSelectedTenant(null);
      fetchData();
    } catch (error) {
      toast.error(t('فشل في تصفير الموارد البشرية') + ': ' + (getErrorMessage(error) || error.message));
    }
  };

  const openEditTenant = (tenant) => {
    setSelectedTenant(tenant);
    // ⭐ قرار المالك (Feb 2026): الدايلوج دائماً يفتح على "عميل فعال" (المربع الوسط) + مشروع واحد.
    //    SuperAdmin هو من يُقرّر الترقية إلى "مؤسسة" يدوياً بالنقر على مربع المؤسسة.
    //    القيم المقترحة لحدود المؤسسة تُحسَب تلقائياً بناءً على استهلاك العميل الحالي —
    //    لن تظهر إلا بعد أن يختار SuperAdmin "مؤسسة".
    const _curBranches = Number(tenant.branches_count || 0);
    const _curUsers = Number(tenant.users_count || 0);
    setTierForm({
      account_tier: 'customer',  // ✅ دائماً المربع الوسط (مربع واحد مع مشروع واحد)
      max_projects: 1,
      // ↓ هذه القيم تظهر فقط إذا رقّى SuperAdmin الحساب إلى مؤسسة:
      max_branches_per_project: Math.max(_curBranches, 5),
      max_users_per_branch: Math.max(_curBranches ? Math.ceil(_curUsers / _curBranches) : 0, 10),
      max_admins_per_project: 2,
    });
    setEditTenantForm({
      name: tenant.name || '',
      name_ar: tenant.name_ar || '',
      name_en: tenant.name_en || '',
      owner_name: tenant.owner_name || '',
      owner_email: tenant.owner_email || '',
      owner_phone: tenant.owner_phone || '',
      subscription_type: tenant.subscription_type || 'trial',
      subscription_end: tenant.subscription_end ? tenant.subscription_end.split('T')[0] : '',
      extend_months: 0,
      max_branches: tenant.max_branches || 1,
      max_users: tenant.max_users || 5,
      send_welcome_email: false,
      temp_password: '',
      logo_url: tenant.logo_url || ''
    });
    // تحويل المسار النسبي إلى مطلق للمعاينة
    const logoUrl = tenant.logo_url || '';
    if (logoUrl.startsWith('/api')) {
      setLogoPreviewUrl(`${API}${logoUrl.replace('/api', '')}`);
    } else {
      setLogoPreviewUrl(logoUrl);
    }
    setLogoFile(null);
    setShowEditTenant(true);
  };

  const updateTenant = async () => {
    setLoading(true);
    try {
      // رفع الشعار أولاً إذا تم اختياره
      let logoUrl = editTenantForm.logo_url;
      
      if (logoFile) {
        const uploadedLogoUrl = await uploadTenantLogo(logoFile, selectedTenant.id);
        if (uploadedLogoUrl) {
          logoUrl = uploadedLogoUrl;
        }
      }

      const updateData = {
        name: editTenantForm.name,
        name_ar: editTenantForm.name_ar,
        name_en: editTenantForm.name_en,
        owner_name: editTenantForm.owner_name,
        owner_email: editTenantForm.owner_email,
        owner_phone: editTenantForm.owner_phone,
        subscription_type: editTenantForm.subscription_type,
        subscription_end: editTenantForm.subscription_end || null,
        extend_months: editTenantForm.extend_months || 0,
        max_branches: editTenantForm.max_branches,
        max_users: editTenantForm.max_users,
        send_welcome_email: editTenantForm.send_welcome_email,
        temp_password: editTenantForm.temp_password,
        // 🔑 كلمة مرور المالك — تُحفَظ في حساب admin + vault لضمان أن زر الترحيب يرسلها بالضبط
        owner_password: (editTenantForm.owner_password || editTenantForm.temp_password || '').trim() || undefined,
        logo_url: logoUrl
      };
      
      await axios.put(`${API}/super-admin/tenants/${selectedTenant.id}`, updateData);
      
      if (editTenantForm.send_welcome_email) {
        toast.success(t('تم تحديث البيانات وإرسال البريد الإلكتروني'), { id: 'tenant-updated' });
      } else {
        toast.success(t('تم تحديث بيانات العميل بنجاح'), { id: 'tenant-updated' });
      }
      
      setShowEditTenant(false);
      setLogoFile(null);
      setLogoPreviewUrl('');
      fetchData();
    } catch (error) {
      toast.error(getErrorMessage(error) || t('فشل في تحديث البيانات'));
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    toast.success(t('تم النسخ'));
  };

  // ==================== Invoice Settings Functions ====================
  
  const fetchInvoiceSettings = async () => {
    try {
      const res = await axios.get(`${API}/system/invoice-settings`);
      setInvoiceSettings(res.data);
    } catch (error) {
      console.log('Error fetching invoice settings');
    }
  };
  
  const saveInvoiceSettings = async () => {
    setLoading(true);
    try {
      await axios.put(`${API}/system/invoice-settings`, invoiceSettings);
      toast.success(t('تم حفظ إعدادات الفاتورة بنجاح'));
      setShowInvoiceSettings(false);
    } catch (error) {
      toast.error(getErrorMessage(error) || t('فشل في حفظ الإعدادات'));
    } finally {
      setLoading(false);
    }
  };

  // فتح أداة قص الصور
  const openImageCropper = (type, aspectRatio = 1, title = t('تعديل الصورة')) => {
    setCropperType(type);
    setCropperAspectRatio(aspectRatio);
    setCropperTitle(title);
    setShowImageCropper(true);
  };

  // معالجة الصورة المقصوصة
  const handleCroppedImage = async (file) => {
    switch (cropperType) {
      case 'system':
        await uploadSystemLogo(file);
        break;
      case 'login':
        await uploadLoginLogo(file);
        break;
      case 'background':
        // رفع الخلفية مباشرة
        setBackgroundsLoading(true);
        try {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('title', newBackgroundTitle || t('خلفية جديدة'));
          formData.append('animation_type', newBackgroundAnimation);
          
          const token = localStorage.getItem('super_admin_token');
          
          const res = await axios.post(`${API}/upload/background`, formData, {
            headers: { 
              'Content-Type': 'multipart/form-data',
              'Authorization': `Bearer ${token}`
            }
          });
          
          setBackgroundSettings(prev => ({
            ...prev,
            backgrounds: [...prev.backgrounds, res.data.background]
          }));
          
          setShowAddBackground(false);
          setNewBackgroundUrl('');
          setNewBackgroundTitle('');
          setNewBackgroundAnimation('fade');
          setSelectedBackgroundFile(null);
          setBackgroundPreviewUrl('');
          toast.success(t('تم رفع الخلفية بنجاح'));
        } catch (error) {
          console.error('Upload background error:', error);
          toast.error(getErrorMessage(error) || t('فشل في رفع الخلفية'));
        } finally {
          setBackgroundsLoading(false);
        }
        break;
      case 'tenant':
        if (selectedTenant) {
          const logoUrl = await uploadTenantLogo(file, selectedTenant.id);
          if (logoUrl) {
            setSelectedTenant({...selectedTenant, logo_url: logoUrl});
            toast.success(t('تم رفع شعار العميل بنجاح'));
          }
        }
        break;
      default:
        break;
    }
  };

  // رفع شعار النظام
  const uploadSystemLogo = async (file) => {
    if (!file) return;
    
    setUploadingSystemLogo(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      // الحصول على الـ token من localStorage
      const token = localStorage.getItem('super_admin_token');
      
      const res = await axios.post(`${API}/upload/logo`, formData, {
        headers: { 
          'Content-Type': 'multipart/form-data',
          'Authorization': `Bearer ${token}`
        }
      });
      
      const logoUrl = res.data.url || res.data.logo_url;
      setInvoiceSettings({...invoiceSettings, system_logo_url: logoUrl});
      setSystemBranding({...systemBranding, logo_url: logoUrl});
      setSystemLogoPreview('');
      setSystemLogoFile(null);
      toast.success(t('تم رفع الشعار بنجاح'));
    } catch (error) {
      console.error('Upload error:', error);
      toast.error(t('فشل في رفع الشعار') + ': ' + (getErrorMessage(error) || error.message));
    } finally {
      setUploadingSystemLogo(false);
    }
  };

  const fetchLoginPageSettings = async () => {
    try {
      const res = await axios.get(`${API}/system/login-page-settings`);
      if (res.data) {
        setLoginPageSettings(res.data);
      }
    } catch (error) {
      console.log('Error fetching login page settings');
    }
  };

  const saveLoginPageSettings = async () => {
    setLoading(true);
    try {
      await axios.put(`${API}/system/login-page-settings`, loginPageSettings);
      toast.success(t('تم حفظ إعدادات صفحة الدخول بنجاح'));
    } catch (error) {
      toast.error(getErrorMessage(error) || t('فشل في حفظ الإعدادات'));
    } finally {
      setLoading(false);
    }
  };

  // ==================== System Branding Functions ====================
  
  const fetchSystemBranding = async () => {
    try {
      const res = await axios.get(`${API}/system/branding`);
      setSystemBranding(res.data);
      if (res.data.logo_url) {
        const logoUrl = res.data.logo_url;
        if (logoUrl.startsWith('/api')) {
          setSystemLogoPreview(`${API}${logoUrl.replace('/api', '')}`);
        } else {
          setSystemLogoPreview(logoUrl);
        }
      }
    } catch (error) {
      console.log('Error fetching system branding');
    }
  };

  // جلب إعدادات المالك
  const fetchOwnerSettings = async () => {
    try {
      const res = await axios.get(`${API}/super-admin/owner-settings`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setOwnerSettings(res.data);
    } catch (error) {
      console.log('Error fetching owner settings');
    }
  };

  // تحديث إعدادات المالك
  const updateOwnerSettings = async () => {
    if (newOwnerPassword && newOwnerPassword !== confirmOwnerPassword) {
      toast.error(t('كلمات المرور غير متطابقة'));
      return;
    }
    
    setSavingOwnerSettings(true);
    try {
      const updateData = {};
      if (newOwnerPassword) {
        updateData.password = newOwnerPassword;
      }
      if (newOwnerSecretKey) {
        updateData.secret_key = newOwnerSecretKey;
      }
      
      if (Object.keys(updateData).length === 0) {
        toast.info(t('لم يتم إجراء أي تغييرات'));
        setSavingOwnerSettings(false);
        return;
      }
      
      const res = await axios.put(`${API}/super-admin/owner-settings`, updateData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      // ✅ إذا طلب الباك-إند الخروج القسري بعد تحديث كلمة المرور/المفتاح السري
      const forceLogout = res?.data?.force_logout;
      
      toast.success(t('تم تحديث إعدادات المالك بنجاح'));
      setNewOwnerPassword('');
      setConfirmOwnerPassword('');
      setNewOwnerSecretKey('');
      
      if (forceLogout) {
        // إظهار رسالة للمالك ثم تسجيل خروجه لإجباره على الدخول ببياناته الجديدة والتحقق OTP
        toast.info(t('سيتم إخراجك الآن — الرجاء الدخول ببيانات الاعتماد الجديدة'));
        setTimeout(() => {
          logout();
          // إعادة تحميل الصفحة لضمان إعادة التوجيه لشاشة تسجيل الدخول
          window.location.reload();
        }, 1500);
      }
    } catch (error) {
      console.error('Error updating owner settings:', error);
      const errorMsg = getErrorMessage(error) || t('فشل في تحديث إعدادات المالك');
      toast.error(errorMsg);
    } finally {
      setSavingOwnerSettings(false);
    }
  };

  // ===== إعدادات البريد الإلكتروني =====
  const fetchEmailSettings = async () => {
    try {
      const res = await axios.get(`${API}/system/email-settings`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setEmailSettings(res.data);
      if (res.data.sender_email) setTestEmailAddr(res.data.sender_email);
    } catch (error) {
      console.log('Error fetching email settings');
    }
  };

  const saveEmailSettings = async () => {
    if (!emailSettings.smtp_user) {
      toast.error(t('يرجى إدخال البريد الإلكتروني'));
      return;
    }
    setSavingEmail(true);
    try {
      const payload = {
        smtp_host: emailSettings.smtp_host || 'mail.privateemail.com',
        smtp_port: emailSettings.smtp_port || 465,
        smtp_user: emailSettings.smtp_user,
        from_name: emailSettings.from_name || 'Maestro EGP',
        sender_email: emailSettings.sender_email || emailSettings.smtp_user,
      };
      if (emailPassword) payload.smtp_password = emailPassword;
      // 📧 بريد الاسترداد (إن تم تعديله)
      if (Array.isArray(emailSettings.recovery_emails) && emailSettings.recovery_emails.length > 0) {
        payload.recovery_emails = emailSettings.recovery_emails;
      }
      await axios.put(`${API}/system/email-settings`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(t('تم حفظ إعدادات البريد بنجاح'));
      setEmailPassword('');
      await fetchEmailSettings();
    } catch (error) {
      toast.error(getErrorMessage(error) || t('فشل في حفظ إعدادات البريد'));
    } finally {
      setSavingEmail(false);
    }
  };

  const sendTestEmail = async () => {
    if (!testEmailAddr) {
      toast.error(t('يرجى إدخال بريد لإرسال الاختبار إليه'));
      return;
    }
    setTestingEmail(true);
    try {
      const res = await axios.post(`${API}/system/test-email`, { email: testEmailAddr }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data.success) {
        toast.success(t('تم إرسال بريد الاختبار بنجاح! تحقق من صندوق الوارد') + ` (${res.data.transport})`);
      } else {
        toast.error(t('فشل إرسال بريد الاختبار — تحقق من كلمة المرور'));
      }
    } catch (error) {
      toast.error(getErrorMessage(error) || t('فشل إرسال بريد الاختبار — تحقق من كلمة المرور والإعدادات'));
    } finally {
      setTestingEmail(false);
    }
  };

  const fetchInbox = async () => {
    setLoadingInbox(true);
    try {
      const res = await axios.get(`${API}/system/inbox?limit=25`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setInboxMessages(res.data.messages || []);
      if ((res.data.messages || []).length === 0) {
        toast.info(t('صندوق الوارد فارغ حالياً'));
      }
    } catch (error) {
      toast.error(getErrorMessage(error) || t('فشل في جلب البريد الوارد — تحقق من كلمة المرور'));
    } finally {
      setLoadingInbox(false);
    }
  };

  // مزامنة تلقائية للوارد: تجلب الرسائل وتُنشئ إشعاراً فورياً لكل بريد جديد (بدون تدخل المستخدم)
  const syncInbox = async (notify = true) => {
    try {
      const res = await axios.get(`${API}/system/inbox/sync?limit=25`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (Array.isArray(res.data.messages) && res.data.messages.length > 0) {
        setInboxMessages(res.data.messages);
      }
      if (notify && (res.data.new_count || 0) > 0) {
        fetchNotifications(); // تحديث جرس الإشعارات فوراً
        toast.success(`📧 ${t('وصلك بريد جديد')} (${res.data.new_count})`);
        try {
          const ctx = new (window.AudioContext || window.webkitAudioContext)();
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.connect(g); g.connect(ctx.destination);
          o.frequency.value = 880; g.gain.value = 0.06;
          o.start(); o.stop(ctx.currentTime + 0.18);
        } catch (e) { /* الصوت اختياري */ }
      }
    } catch (error) {
      /* صامت — التحديث التلقائي لا يزعج المستخدم */
    }
  };


  const saveSystemBranding = async () => {
    setBrandingLoading(true);
    try {
      let logoUrl = systemBranding.logo_url;
      
      // رفع الشعار أولاً إذا تم اختياره
      if (systemLogoFile) {
        const formData = new FormData();
        formData.append('file', systemLogoFile);
        const uploadRes = await axios.post(`${API}/upload/logo`, formData);
        logoUrl = uploadRes.data.logo_url;
      }
      
      await axios.put(`${API}/system/branding`, {
        ...systemBranding,
        logo_url: logoUrl
      });
      
      setSystemBranding(prev => ({ ...prev, logo_url: logoUrl }));
      setSystemLogoFile(null);
      toast.success(t('تم حفظ هوية النظام بنجاح'));
    } catch (error) {
      toast.error(t('فشل في حفظ هوية النظام'));
    } finally {
      setBrandingLoading(false);
    }
  };

  // ==================== Background Management Functions ====================
  
  const fetchBackgroundSettings = async () => {
    try {
      const res = await axios.get(`${API}/login-backgrounds`);
      setBackgroundSettings(res.data);
    } catch (error) {
      console.log('Error fetching background settings');
    }
  };

  const saveBackgroundSettings = async () => {
    setBackgroundsLoading(true);
    try {
      await axios.put(`${API}/login-backgrounds`, backgroundSettings);
      toast.success(t('تم حفظ إعدادات الخلفيات'));
    } catch (error) {
      toast.error(t('فشل في حفظ الإعدادات'));
    } finally {
      setBackgroundsLoading(false);
    }
  };

  // رفع خلفية من الجهاز
  const uploadBackgroundFromDevice = async (file) => {
    if (!file) return;
    
    setBackgroundsLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', newBackgroundTitle || file.name);
      formData.append('animation_type', newBackgroundAnimation);
      
      const token = localStorage.getItem('super_admin_token');
      
      const res = await axios.post(`${API}/upload/background`, formData, {
        headers: { 
          'Content-Type': 'multipart/form-data',
          'Authorization': `Bearer ${token}`
        }
      });
      
      setBackgroundSettings(prev => ({
        ...prev,
        backgrounds: [...prev.backgrounds, res.data.background]
      }));
      
      setShowAddBackground(false);
      setNewBackgroundUrl('');
      setNewBackgroundTitle('');
      setNewBackgroundAnimation('fade');
      setSelectedBackgroundFile(null);
      setBackgroundPreviewUrl('');
      toast.success(t('تم رفع الخلفية بنجاح'));
    } catch (error) {
      console.error('Upload background error:', error);
      toast.error(getErrorMessage(error) || t('فشل في رفع الخلفية'));
    } finally {
      setBackgroundsLoading(false);
    }
  };

  const addNewBackground = async () => {
    if (!newBackgroundUrl) {
      toast.error(t('الرجاء إدخال رابط الصورة'));
      return;
    }
    
    setBackgroundsLoading(true);
    try {
      const token = localStorage.getItem('super_admin_token');
      
      const res = await axios.post(`${API}/login-backgrounds/upload`, null, {
        params: {
          file_url: newBackgroundUrl,
          title: newBackgroundTitle,
          animation_type: newBackgroundAnimation
        },
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      setBackgroundSettings(prev => ({
        ...prev,
        backgrounds: [...prev.backgrounds, res.data.background]
      }));
      
      setShowAddBackground(false);
      setNewBackgroundUrl('');
      setNewBackgroundTitle('');
      setNewBackgroundAnimation('fade');
      toast.success(t('تم إضافة الخلفية'));
    } catch (error) {
      toast.error(t('فشل في إضافة الخلفية'));
    } finally {
      setBackgroundsLoading(false);
    }
  };

  // رفع شعار العميل
  const uploadTenantLogo = async (file, tenantId) => {
    if (!file) return null;
    
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (tenantId) formData.append('tenant_id', tenantId);
      
      const token = localStorage.getItem('super_admin_token');
      
      const res = await axios.post(`${API}/upload/logo`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Authorization': `Bearer ${token}`
        }
      });
      
      return res.data.logo_url;
    } catch (error) {
      toast.error(getErrorMessage(error) || t('فشل في رفع الشعار'));
      return null;
    }
  };

  // رفع شعار صفحة تسجيل الدخول
  const uploadLoginLogo = async (file) => {
    if (!file) return null;
    setLoginLogoUploading(true);
    
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const token = localStorage.getItem('super_admin_token');
      
      const res = await axios.post(`${API}/login-backgrounds/upload-logo`, formData, {
        headers: { 
          'Content-Type': 'multipart/form-data',
          'Authorization': `Bearer ${token}`
        }
      });
      
      // تحديث الشعار في الإعدادات
      setBackgroundSettings(prev => ({
        ...prev,
        logo_url: res.data.logo_url
      }));
      
      toast.success(t('تم رفع شعار صفحة تسجيل الدخول بنجاح'));
      setLoginLogoFile(null);
      setLoginLogoPreview('');
      return res.data.logo_url;
    } catch (error) {
      console.error('Upload login logo error:', error);
      toast.error(getErrorMessage(error) || t('فشل في رفع الشعار'));
      return null;
    } finally {
      setLoginLogoUploading(false);
    }
  };

  // حذف شعار صفحة تسجيل الدخول
  const deleteLoginLogo = async () => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.delete(`${API}/login-backgrounds/logo`, { headers });
      setBackgroundSettings(prev => ({
        ...prev,
        logo_url: ''
      }));
      setLoginLogoPreview('');
      toast.success(t('تم حذف الشعار'));
    } catch (error) {
      toast.error(t('فشل في حذف الشعار'));
    }
  };

  // معاينة ملف شعار صفحة تسجيل الدخول
  const handleLoginLogoFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setLoginLogoFile(file);
      const url = URL.createObjectURL(file);
      setLoginLogoPreview(url);
    }
  };

  const deleteBackground = async (bgId) => {
    try {
      const token = localStorage.getItem('super_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      await axios.delete(`${API}/login-backgrounds/${bgId}`, { headers });
      setBackgroundSettings(prev => ({
        ...prev,
        backgrounds: prev.backgrounds.filter(b => b.id !== bgId)
      }));
      toast.success(t('تم حذف الخلفية'));
    } catch (error) {
      toast.error(t('فشل في حذف الخلفية'));
    }
  };

  const toggleBackgroundActive = (bgId) => {
    setBackgroundSettings(prev => ({
      ...prev,
      backgrounds: prev.backgrounds.map(b => 
        b.id === bgId ? { ...b, is_active: !b.is_active } : b
      )
    }));
  };

  const updateBackgroundAnimation = (bgId, animationType) => {
    setBackgroundSettings(prev => ({
      ...prev,
      backgrounds: prev.backgrounds.map(b => 
        b.id === bgId ? { ...b, animation_type: animationType } : b
      )
    }));
  };

  // ==================== Tenant Features Functions ====================
  
  const openFeaturesModal = async (tenant) => {
    setSelectedTenant(tenant);
    setFeaturesLoading(true);
    
    try {
      const res = await axios.get(`${API}/super-admin/tenants/${tenant.id}/features`);
      setTenantFeatures(res.data.features);
    } catch (error) {
      // استخدام الافتراضي إذا لم تكن هناك ميزات محفوظة
      setTenantFeatures({
        showPOS: true,
        showTables: true,
        showOrders: true,
        showExpenses: true,
        showInventory: true,
        showDelivery: true,
        showReports: true,
        showSettings: true,
        showHR: false,
        showWarehouse: false,
        showCallLogs: false,
        showCallCenter: false,
        showKitchen: false,
        showLoyalty: true,
        showCoupons: true,
        showRecipes: false,
        showReservations: true,
        showReviews: true,
        showSmartReports: true,
        showPurchasing: false,
        showBranchOrders: false,
        settingsUsers: true,
        settingsCustomers: true,
        settingsBranches: true,
        settingsCategories: true,
        settingsProducts: true,
        settingsPrinters: true,
        settingsDeliveryCompanies: true,
        settingsCallCenter: true,
        settingsNotifications: true
      });
    } finally {
      setFeaturesLoading(false);
      setShowFeaturesModal(true);
    }
  };

  const saveTenantFeatures = async () => {
    setFeaturesLoading(true);
    try {
      await axios.put(`${API}/super-admin/tenants/${selectedTenant.id}/features`, tenantFeatures);
      toast.success(t('تم حفظ صلاحيات العميل'));
      setShowFeaturesModal(false);
    } catch (error) {
      toast.error(t('فشل في حفظ الصلاحيات'));
    } finally {
      setFeaturesLoading(false);
    }
  };

  const toggleFeature = (featureKey) => {
    setTenantFeatures(prev => ({
      ...prev,
      [featureKey]: !prev[featureKey]
    }));
  };

  const enableAllFeatures = () => {
    setTenantFeatures({
      showPOS: true,
      showTables: true,
      showOrders: true,
      showExpenses: true,
      showInventory: true,
      showDelivery: true,
      showReports: true,
      showSettings: true,
      showHR: true,
      showWarehouse: true,
      showCallLogs: true,
      showCallCenter: true,
      showKitchen: true,
      showLoyalty: true,
      showCoupons: true,
      showRecipes: true,
      showReservations: true,
      showReviews: true,
      showSmartReports: true,
      showPurchasing: true,
      showBranchOrders: true,
      showCaptainsManagement: true,
      showExternalPurchasesReport: true,
      showPriceIncreaseReport: true,
      settingsUsers: true,
      settingsCustomers: true,
      settingsBranches: true,
      settingsCategories: true,
      settingsProducts: true,
      settingsPrinters: true,
      settingsDeliveryCompanies: true,
      settingsCallCenter: true,
      settingsNotifications: true
    });
  };

  const disableAllFeatures = () => {
    setTenantFeatures({
      showPOS: true, // نقطة البيع إجبارية
      showTables: false,
      showOrders: false,
      showExpenses: false,
      showInventory: false,
      showDelivery: false,
      showReports: false,
      showSettings: true, // الإعدادات إجبارية
      showHR: false,
      showWarehouse: false,
      showCallLogs: false,
      showCallCenter: false,
      showKitchen: false,
      showLoyalty: false,
      showCoupons: false,
      showRecipes: false,
      showReservations: false,
      showReviews: false,
      showSmartReports: false,
      showPurchasing: false,
      showBranchOrders: false,
      showCaptainsManagement: false,
      showExternalPurchasesReport: false,
      showPriceIncreaseReport: false,
      settingsUsers: false,
      settingsCustomers: false,
      settingsBranches: false,
      settingsCategories: false,
      settingsProducts: false,
      settingsPrinters: false,
      settingsDeliveryCompanies: false,
      settingsCallCenter: false,
      settingsNotifications: false
    });
  };

  // ==================== End Tenant Features Functions ====================

  const filteredTenants = tenants.filter(t => 
    (t.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (t.owner_email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (t.slug || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getSubscriptionBadge = (type) => {
    const styles = {
      trial: 'bg-yellow-500/20 text-yellow-400',
      demo: 'bg-gray-500/20 text-gray-400',
      bronze: 'bg-amber-600/20 text-amber-400',
      silver: 'bg-gray-400/20 text-gray-300',
      gold: 'bg-yellow-500/20 text-yellow-400'
    };
    const labels = { 
      trial: t('تجريبي'), 
      demo: t('عرض'),
      bronze: '🥉 ' + t('برونزية'), 
      silver: '🥈 ' + t('فضية'), 
      gold: '🥇 ' + t('ذهبية')
    };
    return <Badge className={styles[type] || 'bg-gray-500/20 text-gray-400'}>{labels[type] || t('غير محدد')}</Badge>;
  };

  const getStatusBadge = (status) => {
    const styles = {
      pending: 'bg-yellow-500/20 text-yellow-400',
      preparing: 'bg-blue-500/20 text-blue-400',
      ready: 'bg-green-500/20 text-green-400',
      delivered: 'bg-gray-500/20 text-gray-400',
      cancelled: 'bg-red-500/20 text-red-400'
    };
    const labels = {
      pending: t('قيد الانتظار'),
      preparing: t('قيد التحضير'),
      ready: t('جاهز'),
      delivered: t('تم التسليم'),
      cancelled: t('ملغي')
    };
    return <Badge className={styles[status]}>{labels[status] || status}</Badge>;
  };

  // ==================== useEffect Hooks ====================
  
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      verifyToken();
    } else {
      localStorage.removeItem('super_admin_token');
    }
  }, [token]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchData();
      fetchBackgroundSettings();
      fetchSystemBranding();
      fetchInvoiceSettings();
      fetchLoginPageSettings();
      fetchNotifications();
      fetchNotificationSettings();
      fetchExpiringSubscriptions();
      fetchSubscriptionsDashboard();
      fetchOwnerSettings();
      fetchEmailSettings();
      fetchCurrencySettings();
      fetchSalesSummary();
      fetchSubscriptionPrices();
      syncInbox(false); // مزامنة أولى صامتة (تعليم الرسائل الحالية كمرئية)
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated && tenants.length > 0) {
      fetchAllDevices();
    }
  }, [isAuthenticated, tenants.length]);

  useEffect(() => {
    let interval;
    if (isAuthenticated) {
      interval = setInterval(() => {
        fetchNotifications();
        fetchExpiringSubscriptions();
      }, 30000);
    }
    return () => clearInterval(interval);
  }, [isAuthenticated]);

  // فحص تلقائي سريع للبريد الوارد كل 15 ثانية + إشعار فوري باسم المرسل والمحتوى
  useEffect(() => {
    let interval;
    if (isAuthenticated) {
      interval = setInterval(() => syncInbox(true), 15000);
    }
    return () => clearInterval(interval);
  }, [isAuthenticated]);

  useEffect(() => {
    let interval;
    if (showLiveView && selectedTenant) {
      fetchLiveStats(selectedTenant.id);
      interval = setInterval(() => fetchLiveStats(selectedTenant.id), 10000);
    }
    return () => clearInterval(interval);
  }, [showLiveView, selectedTenant]);

  // Login/Register Screen — تم إلغاؤها. الدخول يتم فقط من الصفحة الرئيسية /login
  // إذا لم يكن المستخدم مسجّل الدخول → أعِد توجيهه للصفحة الرئيسية
  // ⚠️ ننتظر انتهاء verifyToken أولاً لتفادي إعادة توجيه مبكرة بعد الدخول من /login
  useEffect(() => {
    if (!isAuthenticated && !verifyingToken) {
      try { navigate('/login', { replace: true }); } catch (_) { window.location.href = '/login'; }
    }
  }, [isAuthenticated, verifyingToken, navigate]);
  
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#070E22] flex items-center justify-center" dir="rtl" data-testid="sa-redirect-loading">
        <div className="text-center text-gray-400">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-amber-400 mx-auto mb-3"></div>
          <p>{verifyingToken ? t('جاري التحقق من الجلسة...') : t('جاري التحويل إلى صفحة تسجيل الدخول...')}</p>
        </div>
      </div>
    );
  }

  // مكون بطاقة العميل
  const sendWelcomeToOwner = async (tenant) => {
    // Preflight: تحقق أن قناة واحدة على الأقل متاحة
    try {
      const st = await axios.get(`${API}/super-admin/delivery-channels/status`, { withCredentials: true });
      if (!st.data?.any_ready) {
        const msg = t('لا توجد قناة إرسال مُتاحة حالياً!') + '\n\n' +
          `📧 ${t('البريد')}: ${st.data?.email?.detail}\n` +
          `💬 ${t('واتساب')}: ${st.data?.whatsapp?.detail}\n` +
          `📱 SMS: ${st.data?.sms?.detail}\n\n` +
          t('يجب تفعيل قناة واحدة على الأقل قبل الإرسال.');
        toast.error(msg, { duration: 12000 });
        return;
      }
    } catch (_) { /* استمر إذا فشل الفحص */ }
    // ✨ خيار جديد: اسمح للمالك بكتابة كلمة مرور جديدة تُحفظ في vault وتُرسَل مطابقة
    const typed = window.prompt(
      t('كلمة المرور المطلوب إرسالها للمالك') + ':\n\n' +
      t('اتركها فارغة لاستخدام الحالية المحفوظة (إن كانت غير مطابقة، اكتب واحدة جديدة هنا).') + '\n\n' +
      `${tenant.owner_email || t('بلا بريد')}\n${tenant.owner_phone || t('بلا هاتف')}`,
      ''
    );
    if (typed === null) return; // ألغى المستخدم
    const customPassword = (typed || '').trim();
    try {
      toast.loading(t('جاري الإرسال...'), { id: 'welcome-owner' });
      const body = customPassword ? { custom_password: customPassword } : {};
      const res = await axios.post(`${API}/super-admin/tenants/${tenant.id}/send-welcome-to-owner`, body, { withCredentials: true });
      const o = res.data?.owner || {};
      toast.dismiss('welcome-owner');
      const parts = [];
      if (o.email_sent) parts.push(`✅ ${t('البريد')}: ${o.email}`);
      else if (o.email) parts.push(`❌ ${t('البريد')}: ${o.email} (${o.email_error})`);
      if (o.whatsapp_sent) parts.push(`✅ ${t('واتساب')}: ${o.phone}`);
      else if (o.phone && o.whatsapp_error) parts.push(`⚠️ ${t('واتساب')}: ${o.whatsapp_error}`);
      if (o.sms_sent) parts.push(`✅ SMS: ${o.phone} (${t('احتياطي')})`);
      else if (o.sms_error && o.sms_error !== 'sms_not_configured') parts.push(`❌ SMS: ${o.sms_error}`);
      if (customPassword) parts.unshift(`🔐 ${t('كلمة المرور المُحدَّثة')}: ${customPassword}`);
      if (o.ok) toast.success((t('تم إرسال الترحيب لمالك') + ` ${tenant.name || tenant.slug}\n`) + parts.join('\n'), { duration: 10000 });
      else toast.error(t('فشل الإرسال') + '\n' + parts.join('\n'), { duration: 15000 });
    } catch (e) {
      toast.dismiss('welcome-owner');
      toast.error(e.response?.data?.detail || t('فشل إرسال الترحيب'));
    }
  };

  const TenantCard = ({ tenant, isDemo = false }) => (
    <div 
      className={`flex items-center justify-between p-4 rounded-lg hover:bg-[#1A284E]/50 transition-colors ${
        isDemo ? 'bg-yellow-900/20 border border-yellow-700/30' : 'bg-[#1A284E]/30'
      }`}
    >
      <div className="flex items-center gap-4">
        <div className={`w-3 h-3 rounded-full ${tenant.is_active ? 'bg-green-500' : 'bg-red-500'}`} />
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-white" data-testid={`tenant-row-name-${tenant.id}`}>{lang === 'en' ? (tenant.name_en || tenant.name || tenant.slug || t('بدون اسم')) : (tenant.name || tenant.name_en || tenant.slug || t('بدون اسم'))}</h3>
            {isDemo && (
              <Badge className="bg-yellow-500/20 text-yellow-400 text-xs">
                {t('تجريبي')}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-3 text-sm text-gray-400">
            <span className="flex items-center gap-1">
              <Mail className="h-3 w-3" />
              {tenant.owner_email || '-'}
            </span>
            <span className="flex items-center gap-1">
              <Globe className="h-3 w-3" />
              /{tenant.slug || '-'}
            </span>
          </div>
        </div>
      </div>
      
      <div className="flex items-center gap-4">
        <div className="text-center">
          <p className="text-sm text-gray-400">{t('المستخدمين')}</p>
          <p className="font-bold">{tenant.users_count || 0}</p>
        </div>
        <div className="text-center">
          <p className="text-sm text-gray-400">{t('الفروع')}</p>
          <p className="font-bold">{tenant.branches_count || 0}</p>
        </div>
        <div className="text-center">
          <p className="text-sm text-gray-400">{t('الطلبات')}</p>
          <p className="font-bold">{tenant.orders_count || 0}</p>
        </div>
        {/* تم إخفاء عمود الأجهزة لأن تطبيق سطح المكتب تم حذفه */}
        
        {getSubscriptionBadge(tenant.subscription_type)}
        
        <div className="flex items-center gap-1">
          {/* عرض مباشر */}
          <Button variant="ghost" size="icon" onClick={() => openLiveView(tenant)} className="hover:bg-gray-600" title={t('عرض مباشر')}>
            <Activity className="h-4 w-4 text-green-400" />
          </Button>
          {/* الدخول كعميل */}
          <Button variant="ghost" size="icon" onClick={() => impersonateTenant(tenant)} className="hover:bg-gray-600" title={t('الدخول كعميل')}>
            <ExternalLink className="h-4 w-4 text-blue-400" />
          </Button>
          {/* تعديل */}
          <Button variant="ghost" size="icon" onClick={() => openEditTenant(tenant)} className="hover:bg-gray-600" title={t('تعديل')}>
            <Edit className="h-4 w-4 text-yellow-400" />
          </Button>
          {/* ترحيب للمالك — يرسل بيانات الدخول عبر البريد + الواتساب (وSMS كـ fallback) */}
          <Button
            variant="ghost" size="icon"
            onClick={() => sendWelcomeToOwner(tenant)}
            className="hover:bg-emerald-600/30 border border-emerald-500/20"
            title={t('إرسال ترحيب للعميل — بيانات دخول + رمز تحقق (بريد + واتساب + SMS احتياطي)')}
            data-testid={`welcome-owner-${tenant.id}`}
          >
            <Send className="h-4 w-4 text-emerald-400" />
          </Button>
          {/* الميزات والصلاحيات */}
          <Button variant="ghost" size="icon" onClick={() => openFeaturesModal(tenant)} className="hover:bg-gray-600" title={t('الميزات والصلاحيات')}>
            <Settings className="h-4 w-4 text-amber-400" />
          </Button>
          {/* ⭐ تحويل مستوى الحساب (تجريبي / عميل فعال / مؤسسة) */}
          <Button
            variant="ghost" size="icon"
            onClick={() => {
              setSelectedTenant(tenant);
              // ⭐ قرار المالك (Feb 7, 2026): الدايلوج يفتح على المستوى الفعلي الحالي للعميل.
              //    - إذا كان enterprise  → يفتح على مؤسسة ويُظهر الحدود الحالية.
              //    - إذا كان customer/trial → يفتح على المربع المناسب.
              const _curBranches = Number(tenant.branches_count || 0);
              const _curUsers = Number(tenant.users_count || 0);
              const _curTier = tenant.account_tier === 'enterprise'
                ? 'enterprise'
                : (tenant.account_tier === 'trial' || tenant.is_demo)
                  ? 'trial'
                  : 'customer';
              setTierForm({
                account_tier: _curTier,
                max_projects: _curTier === 'enterprise' ? Number(tenant.max_projects || 1) : 1,
                max_branches_per_project: _curTier === 'enterprise'
                  ? Number(tenant.max_branches_per_project || Math.max(_curBranches, 5))
                  : Math.max(_curBranches, 5),
                max_users_per_branch: _curTier === 'enterprise'
                  ? Number(tenant.max_users_per_branch || 10)
                  : Math.max(_curBranches ? Math.ceil(_curUsers / _curBranches) : 0, 10),
                max_admins_per_project: _curTier === 'enterprise'
                  ? Number(tenant.max_admins_per_project || 2)
                  : 2,
              });
              // 🧹 Feb 2026: امسح أي toast قديم عالق (مثل "فشل التحويل" من محاولة سابقة)
              try { toast.dismiss(); } catch(_){}
              setShowChangeTier(true);
            }}
            className={
              tenant.account_tier === 'enterprise'
                ? 'hover:bg-amber-600/30 border border-amber-500/40 bg-amber-500/10'
                : tenant.account_tier === 'customer' || (!tenant.account_tier && !tenant.is_demo)
                  ? 'hover:bg-amber-600/30 border border-amber-500/40 bg-amber-500/10 animate-pulse'
                  : 'hover:bg-gray-600'
            }
            title={
              tenant.account_tier === 'enterprise'
                ? t('تعديل حدود المؤسسة')
                : (tenant.account_tier === 'customer' || (!tenant.account_tier && !tenant.is_demo))
                  ? t('⚡ ترقية إلى مؤسسة — فتح إدارة المشاريع')
                  : t('تحويل مستوى الحساب')
            }
            data-testid={`change-tier-${tenant.id}`}
          >
            <Crown className={`h-4 w-4 ${
              tenant.account_tier === 'enterprise' ? 'text-amber-400' :
              tenant.account_tier === 'customer' || (!tenant.account_tier && !tenant.is_demo) ? 'text-amber-300' :
              'text-yellow-500'
            }`} />
          </Button>
          {/* التفاصيل */}
          <Button variant="ghost" size="icon" onClick={() => viewTenantDetails(tenant)} className="hover:bg-gray-600" title={t('التفاصيل')}>
            <Eye className="h-4 w-4 text-gray-400" />
          </Button>
          {/* كلمة المرور */}
          <Button variant="ghost" size="icon" onClick={() => { setSelectedTenant(tenant); setShowResetPassword(true); }} className="hover:bg-gray-600" title={t('كلمة المرور')}>
            <Key className="h-4 w-4 text-gray-400" />
          </Button>
          {/* تفعيل/تعطيل */}
          <Button variant="ghost" size="icon" onClick={() => toggleTenantStatus(tenant)} className="hover:bg-gray-600" title={tenant.is_active ? t('تعطيل') : t('تفعيل')}>
            {tenant.is_active ? <Power className="h-4 w-4 text-green-400" /> : <PowerOff className="h-4 w-4 text-red-400" />}
          </Button>
          {/* تصفير المبيعات */}
          <Button variant="ghost" size="icon" onClick={() => { setSelectedTenant(tenant); setShowResetSalesConfirm(true); }} className="hover:bg-gray-600" title={t('تصفير المبيعات')}>
            <RotateCcw className="h-4 w-4 text-orange-400" />
          </Button>
          {/* تصفير فرع محدد */}
          <Button
            variant="ghost"
            size="icon"
            onClick={async () => {
              setSelectedTenant(tenant);
              await fetchTenantBranches(tenant.id);
              setShowResetBranchDialog(true);
            }}
            className="hover:bg-gray-600"
            title={t('تصفير فرع محدد')}
            data-testid={`reset-branch-${tenant.id}`}
          >
            <Store className="h-4 w-4 text-pink-400" />
          </Button>
          {/* تصفير المخزون */}
          <Button variant="ghost" size="icon" onClick={() => { setSelectedTenant(tenant); setShowResetInventoryConfirm(true); }} className="hover:bg-gray-600" title={t('تصفير المخزون')}>
            <Package className="h-4 w-4 text-amber-400" />
          </Button>
          {/* تصفير الموارد البشرية */}
          <Button variant="ghost" size="icon" onClick={() => { setSelectedTenant(tenant); setShowResetHRConfirm(true); }} className="hover:bg-gray-600" title={t('تصفير الموارد البشرية')} data-testid={`reset-hr-${tenant.id}`}>
            <Users className="h-4 w-4 text-teal-400" />
          </Button>
          {/* حذف */}
          <Button variant="ghost" size="icon" onClick={() => { setSelectedTenant(tenant); setShowDeleteConfirm(true); }} className="hover:bg-red-600" title={t('حذف')}>
            <Trash2 className="h-4 w-4 text-red-400" />
          </Button>
        </div>
      </div>
    </div>
  );

  // Main Dashboard
  return (
    <div className="min-h-screen bg-[#070E22] text-white" dir="rtl">
      <Toaster position="top-center" richColors />
      
      {/* Header */}
      <header className="relative bg-[#0F1A3A] border-b-2 border-amber-500/40 px-6 py-4 sticky top-0 z-50">
        <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-amber-400/70 to-transparent" />
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => navigate('/')}
              className="text-gray-400 hover:text-white"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="w-10 h-10 bg-amber-500/20 rounded-xl flex items-center justify-center">
              <Crown className="h-5 w-5 text-amber-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Maestro EGP</h1>
              <p className="text-sm text-gray-400">{t('لوحة تحكم المالك')}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {/* زر الإشعارات */}
            <div className="relative">
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setShowNotifications(!showNotifications)}
                className="text-gray-400 hover:text-white relative"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Button>
              
              {/* قائمة الإشعارات المنسدلة */}
              {showNotifications && (
                <div className="absolute left-0 top-12 w-96 bg-[#0F1A3A] border border-[#2A3A66] rounded-xl shadow-2xl z-50 overflow-hidden">
                  <div className="p-4 border-b border-[#2A3A66] flex items-center justify-between">
                    <h3 className="font-bold flex items-center gap-2">
                      <Bell className="h-4 w-4 text-amber-400" />
                      {t('الإشعارات')}
                    </h3>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setShowNotificationSettings(true)} className="text-gray-400 hover:text-white">
                        <Settings className="h-4 w-4" />
                      </Button>
                      {unreadCount > 0 && (
                        <Button size="sm" variant="ghost" onClick={markAllNotificationsAsRead} className="text-xs text-amber-400">
                          {t('تعليم الكل كمقروء')}
                        </Button>
                      )}
                    </div>
                  </div>
                  
                  {/* تنبيه الاشتراكات المنتهية */}
                  {(expiringSubscriptions.expiring_soon.length > 0 || expiringSubscriptions.already_expired.length > 0) && (
                    <div className="p-3 bg-orange-500/10 border-b border-[#2A3A66]">
                      <p className="text-xs text-orange-400 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4" />
                        {expiringSubscriptions.already_expired.length > 0 && (
                          <span>{expiringSubscriptions.already_expired.length} {t('اشتراك منتهي')}</span>
                        )}
                        {expiringSubscriptions.expiring_soon.length > 0 && (
                          <span>{expiringSubscriptions.expiring_soon.length} {t('اشتراك قارب على الانتهاء')}</span>
                        )}
                      </p>
                    </div>
                  )}
                  
                  <ScrollArea className="max-h-80">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-gray-500">
                        <Bell className="h-10 w-10 mx-auto mb-2 opacity-50" />
                        <p>{t('لا توجد إشعارات')}</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-gray-700">
                        {notifications.map((notification) => (
                          <div 
                            key={notification.id} 
                            className={`p-3 hover:bg-[#1A284E]/50 cursor-pointer ${!notification.is_read ? 'bg-amber-500/5' : ''}`}
                            onClick={() => markNotificationAsRead(notification.id)}
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <p className={`text-sm ${!notification.is_read ? 'font-bold' : ''}`}>
                                  {notification.title}
                                </p>
                                <p className="text-xs text-gray-400 mt-1">{notification.message}</p>
                                <p className="text-xs text-gray-500 mt-1">
                                  {new Date(notification.created_at).toLocaleString('en-US')}
                                </p>
                              </div>
                              <Button 
                                size="icon" 
                                variant="ghost" 
                                className="h-6 w-6 text-gray-500 hover:text-red-400"
                                onClick={(e) => { e.stopPropagation(); deleteNotification(notification.id); }}
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                  
                  {notifications.length > 0 && (
                    <div className="p-3 border-t border-[#2A3A66]">
                      <Button size="sm" variant="ghost" onClick={clearAllNotifications} className="w-full text-red-400 hover:text-red-300">
                        <Trash2 className="h-4 w-4 ml-2" />
                        {t('حذف جميع الإشعارات')}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
            
            {/* Language Switcher */}
            <LanguageSwitcher />
            
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setShowInvoiceSettings(true)}
              className="border-[#2A3A66] text-gray-300 hover:bg-[#1A284E]"
            >
              <Palette className="h-4 w-4 ml-2" />
              {t('الهوية البصرية')}
            </Button>
            <span className="text-sm text-gray-400">{t(user?.full_name) || user?.full_name}</span>
            <Button variant="ghost" size="icon" onClick={logout} className="text-gray-400 hover:text-white">
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-[#0F1A3A]/50 border-[#2A3A66]">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-400">{t('إجمالي العملاء')}</p>
                  <p className="text-3xl font-bold mt-1">{stats?.total_tenants || 0}</p>
                </div>
                <div className="w-12 h-12 bg-amber-500/20 rounded-xl flex items-center justify-center">
                  <Building2 className="h-6 w-6 text-amber-400" />
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-[#0F1A3A]/50 border-[#2A3A66]">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-400">{t('العملاء النشطون')}</p>
                  <p className="text-3xl font-bold mt-1 text-green-400">{stats?.active_tenants || 0}</p>
                </div>
                <div className="w-12 h-12 bg-green-500/20 rounded-xl flex items-center justify-center">
                  <Power className="h-6 w-6 text-green-400" />
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-[#0F1A3A]/50 border-[#2A3A66]">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-400">{t('إجمالي المستخدمين')}</p>
                  <p className="text-3xl font-bold mt-1">{stats?.total_users || 0}</p>
                </div>
                <div className="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center">
                  <Users className="h-6 w-6 text-blue-400" />
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-[#0F1A3A]/50 border-[#2A3A66]">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-400">{t('إجمالي المبيعات')}</p>
                  <p className="text-2xl font-bold mt-1 text-green-400">{formatPrice(stats?.total_sales || 0)}</p>
                </div>
                <div className="w-12 h-12 bg-green-500/20 rounded-xl flex items-center justify-center">
                  <DollarSign className="h-6 w-6 text-green-400" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Subscription Stats */}
        {stats?.subscription_stats && Object.keys(stats.subscription_stats).length > 0 && (
          <Card className="bg-[#0F1A3A]/50 border-[#2A3A66]">
            <CardHeader>
              <CardTitle className="text-lg">{t('الاشتراكات')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center p-4 bg-yellow-500/10 rounded-lg">
                  <p className="text-2xl font-bold text-yellow-400">{stats.subscription_stats.trial || 0}</p>
                  <p className="text-sm text-gray-400">{t('تجريبي')}</p>
                </div>
                <div className="text-center p-4 bg-blue-500/10 rounded-lg">
                  <p className="text-2xl font-bold text-blue-400">{stats.subscription_stats.basic || 0}</p>
                  <p className="text-sm text-gray-400">{t('أساسي')}</p>
                </div>
                <div className="text-center p-4 bg-amber-500/10 rounded-lg">
                  <p className="text-2xl font-bold text-amber-400">{stats.subscription_stats.premium || 0}</p>
                  <p className="text-sm text-gray-400">{t('مميز')}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Currency Reports Card - تقارير العملات */}
        <Card className="bg-[#0F1A3A]/50 border-[#2A3A66]">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Coins className="h-5 w-5 text-yellow-400" />
              {t('تقارير العملات والمبيعات')}
            </CardTitle>
            <div className="flex items-center gap-3">
              <Select 
                value={currencySettings.preferred_currency} 
                onValueChange={(value) => {
                  setCurrencySettings({...currencySettings, preferred_currency: value});
                  fetchSalesSummary(value);
                }}
              >
                <SelectTrigger className="w-40 bg-[#1A284E]/50 border-[#2A3A66]">
                  <SelectValue placeholder={t('اختر العملة')} />
                </SelectTrigger>
                <SelectContent className="bg-[#0F1A3A] border-[#2A3A66]">
                  <SelectItem value="USD">🇺🇸 {t('دولار أمريكي')}</SelectItem>
                  <SelectItem value="IQD">🇮🇶 {t('دينار عراقي')}</SelectItem>
                  <SelectItem value="SAR">🇸🇦 {t('ريال سعودي')}</SelectItem>
                  <SelectItem value="AED">🇦🇪 {t('درهم إماراتي')}</SelectItem>
                  <SelectItem value="EGP">🇪🇬 {t('جنيه مصري')}</SelectItem>
                  <SelectItem value="EUR">🇪🇺 {t('يورو')}</SelectItem>
                  <SelectItem value="JOD">🇯🇴 {t('دينار أردني')}</SelectItem>
                  <SelectItem value="KWD">🇰🇼 {t('دينار كويتي')}</SelectItem>
                </SelectContent>
              </Select>
              <Button 
                onClick={fetchLiveRates} 
                variant="outline" 
                size="sm" 
                className="border-[#2A3A66] gap-2"
                disabled={loadingLiveRates}
              >
                {loadingLiveRates ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUpDown className="h-4 w-4" />}
                {t('أسعار حية')}
              </Button>
              <Button 
                onClick={() => setShowCurrencySettingsModal(true)} 
                variant="outline" 
                size="icon" 
                className="border-[#2A3A66]"
              >
                <Settings className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {loadingSalesSummary ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
                <span className="mr-3 text-gray-400">{t('جاري تحميل البيانات...')}</span>
              </div>
            ) : salesSummary ? (
              <div className="space-y-6">
                {/* ملخص المبيعات الإجمالي */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-gradient-to-br from-green-500/20 to-green-600/10 rounded-xl p-4 border border-green-500/20">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-500/20 rounded-lg">
                        <DollarSign className="h-5 w-5 text-green-400" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-400">{t('إجمالي المبيعات')}</p>
                        <p className="text-2xl font-bold text-green-400">
                          {new Intl.NumberFormat('en-US', {maximumFractionDigits: 2}).format(salesSummary.total_sales_converted || 0)} {salesSummary.display_currency_symbol || '$'}
                        </p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-gradient-to-br from-blue-500/20 to-blue-600/10 rounded-xl p-4 border border-blue-500/20">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-500/20 rounded-lg">
                        <ShoppingCart className="h-5 w-5 text-blue-400" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-400">{t('إجمالي الطلبات')}</p>
                        <p className="text-2xl font-bold text-blue-400">
                          {new Intl.NumberFormat('en-US').format(salesSummary.total_orders || 0)}
                        </p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-gradient-to-br from-amber-500/20 to-amber-600/10 rounded-xl p-4 border border-amber-500/20">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-amber-500/20 rounded-lg">
                        <Building2 className="h-5 w-5 text-amber-400" />
                      </div>
                      <div>
                        <p className="text-sm text-gray-400">{t('العملاء النشطين')}</p>
                        <p className="text-2xl font-bold text-amber-400">
                          {salesSummary.active_tenants || 0}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* تفاصيل المبيعات حسب العميل */}
                {salesSummary.tenant_sales && salesSummary.tenant_sales.length > 0 && (
                  <div className="bg-[#1A284E]/30 rounded-xl p-4">
                    <h3 className="font-bold mb-4 flex items-center gap-2">
                      <BarChart3 className="h-5 w-5 text-blue-400" />
                      {t('المبيعات حسب العميل')} ({t('بـ')} {currencySettings.preferred_currency})
                    </h3>
                    <div className="space-y-2">
                      {salesSummary.tenant_sales.map((tenant, idx) => (
                        <div key={idx} className="flex items-center justify-between bg-[#0F1A3A]/50 rounded-lg p-3">
                          <div className="flex items-center gap-3">
                            <span className="text-gray-400">{idx + 1}.</span>
                            <span className="font-medium">{lang === 'en' ? (tenant.name_en || tenant.name) : (tenant.name || tenant.name_en)}</span>
                          </div>
                          <div className="text-left">
                            <p className="font-bold text-green-400">
                              {new Intl.NumberFormat('en-US', {maximumFractionDigits: 2}).format(tenant.converted_sales || 0)} {salesSummary.display_currency_symbol}
                            </p>
                            <p className="text-xs text-gray-500">
                              {tenant.original_currency}: {new Intl.NumberFormat('en-US').format(tenant.original_sales || 0)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* أسعار الصرف الحية */}
                {liveRates && liveRates.rates && (
                  <div className="bg-[#1A284E]/30 rounded-xl p-4">
                    <h3 className="font-bold mb-4 flex items-center gap-2">
                      <ArrowUpDown className="h-5 w-5 text-yellow-400" />
                      {t('أسعار الصرف')} {liveRates.success ? t('(حية)') : t('(ثابتة)')}
                      {liveRates.fetched_at && (
                        <span className="text-xs text-gray-500 mr-2">
                          {t('آخر تحديث')}: {new Date(liveRates.fetched_at).toLocaleTimeString('en-US')}
                        </span>
                      )}
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {Object.entries(liveRates.rates).map(([code, rates]) => (
                        <div key={code} className="bg-[#0F1A3A]/50 rounded-lg p-3 text-center">
                          <p className="text-lg font-bold">{code}</p>
                          <p className="text-sm text-gray-400">
                            1 USD = {rates.rate_from_usd?.toFixed(code === 'IQD' ? 0 : 4) || '-'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-400">
                <Coins className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>{t('اختر عملة لعرض تقارير المبيعات المحولة')}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Tenants List */}
        <Card className="bg-[#0F1A3A]/50 border-[#2A3A66]">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">{t('إدارة العملاء')}</CardTitle>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder={t('بحث...')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pr-10 bg-[#1A284E]/50 border-[#2A3A66] w-64"
                />
              </div>
              <Button onClick={() => fetchData()} variant="outline" size="icon" className="border-[#2A3A66]">
                <RefreshCw className="h-4 w-4" />
              </Button>
              <Button onClick={() => setShowNewTenant(true)} className="bg-amber-600 hover:bg-amber-700 gap-2">
                <Plus className="h-4 w-4" />
                {t('عميل جديد')}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {/* تبويبات لفصل العملاء الفعليين عن الحسابات التجريبية */}
            <Tabs defaultValue="active" className="w-full" onValueChange={(v) => { if (v === 'security' && !securityLog) fetchSecurityLog(); if (v === 'shift-audit') fetchShiftReportsAudit(); }}>
              <TabsList className="grid w-full grid-cols-8 mb-4 bg-[#1A284E]/50">
                <TabsTrigger value="active" className="data-[state=active]:bg-green-600">
                  <Users className="h-4 w-4 ml-2" />
                  {t('العملاء')} ({tenants.filter(t => !t.is_demo && t.subscription_type !== 'demo').length})
                </TabsTrigger>
                <TabsTrigger value="demo" className="data-[state=active]:bg-yellow-600">
                  <Play className="h-4 w-4 ml-2" />
                  {t('التجريبية')} ({tenants.filter(t => t.is_demo || t.subscription_type === 'demo').length})
                </TabsTrigger>
                <TabsTrigger value="subscriptions" className="data-[state=active]:bg-amber-600">
                  <Calendar className="h-4 w-4 ml-2" />
                  {t('الاشتراكات')}
                </TabsTrigger>
                <TabsTrigger value="all" className="data-[state=active]:bg-gray-600">
                  <Layers className="h-4 w-4 ml-2" />
                  {t('الكل')} ({tenants.length})
                </TabsTrigger>
                <TabsTrigger value="biometric" className="data-[state=active]:bg-indigo-600" data-testid="biometric-health-tab">
                  <Fingerprint className="h-4 w-4 ml-2" />
                  {t('صحّة البصمة')}
                </TabsTrigger>
                <TabsTrigger value="messages" className="data-[state=active]:bg-teal-600" data-testid="messages-log-tab">
                  <Mail className="h-4 w-4 ml-2" />
                  {t('سجل الرسائل')}
                </TabsTrigger>
                <TabsTrigger value="shift-audit" className="data-[state=active]:bg-emerald-600" data-testid="shift-audit-tab">
                  <Calendar className="h-4 w-4 ml-2" />
                  {t('تقارير الورديات')}
                </TabsTrigger>
                <TabsTrigger value="security" className="data-[state=active]:bg-red-600" data-testid="security-log-tab">
                  <Shield className="h-4 w-4 ml-2" />
                  {t('السجل الأمني')}
                </TabsTrigger>
              </TabsList>
              
              {/* العملاء الفعليين */}
              <TabsContent value="active">
                <div className="space-y-3">
                  {filteredTenants.filter(t => !t.is_demo && t.subscription_type !== 'demo').length === 0 ? (
                    <p className="text-center text-gray-400 py-8">{t('لا يوجد عملاء فعليين')}</p>
                  ) : (
                    filteredTenants.filter(t => !t.is_demo && t.subscription_type !== 'demo').map((tenant) => (
                      <TenantCard key={tenant.id} tenant={tenant} />
                    ))
                  )}
                </div>
              </TabsContent>
              
              {/* الحسابات التجريبية */}
              <TabsContent value="demo">
                <div className="space-y-3">
                  {filteredTenants.filter(t => t.is_demo || t.subscription_type === 'demo').length === 0 ? (
                    <p className="text-center text-gray-400 py-8">{t('لا توجد حسابات تجريبية')}</p>
                  ) : (
                    filteredTenants.filter(t => t.is_demo || t.subscription_type === 'demo').map((tenant) => (
                      <TenantCard key={tenant.id} tenant={tenant} isDemo />
                    ))
                  )}
                </div>
              </TabsContent>
              
              {/* إدارة الأجهزة المرخصة */}
              <TabsContent value="devices">
                {loadingDevices ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
                    <span className="mr-3 text-gray-400">{t('جاري تحميل بيانات الأجهزة...')}</span>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* ملخص الأجهزة */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="bg-gradient-to-br from-green-500/20 to-green-600/10 rounded-xl p-4 border border-green-500/20">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-green-500/20 rounded-lg">
                            <Monitor className="h-5 w-5 text-green-400" />
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-green-400">{devicesStats.activeDevices}</p>
                            <p className="text-xs text-gray-400">{t('جهاز نشط')}</p>
                          </div>
                        </div>
                      </div>
                      
                      <div className="bg-gradient-to-br from-blue-500/20 to-blue-600/10 rounded-xl p-4 border border-blue-500/20">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-blue-500/20 rounded-lg">
                            <Layers className="h-5 w-5 text-blue-400" />
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-blue-400">{devicesStats.totalMaxDevices}</p>
                            <p className="text-xs text-gray-400">{t('إجمالي الحد الأقصى')}</p>
                          </div>
                        </div>
                      </div>
                      
                      <div className="bg-gradient-to-br from-orange-500/20 to-orange-600/10 rounded-xl p-4 border border-orange-500/20">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-orange-500/20 rounded-lg">
                            <Users className="h-5 w-5 text-orange-400" />
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-orange-400">
                              {tenants.filter(t => (t.devices_count || 0) > 0).length}
                            </p>
                            <p className="text-xs text-gray-400">{t('عميل لديه أجهزة')}</p>
                          </div>
                        </div>
                      </div>
                      
                      <div className="bg-gradient-to-br from-amber-500/20 to-amber-600/10 rounded-xl p-4 border border-amber-500/20">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-amber-500/20 rounded-lg">
                            <TrendingUp className="h-5 w-5 text-amber-400" />
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-amber-400">
                              {devicesStats.totalMaxDevices > 0 
                                ? Math.round((devicesStats.activeDevices / devicesStats.totalMaxDevices) * 100) 
                                : 0}%
                            </p>
                            <p className="text-xs text-gray-400">{t('نسبة الاستخدام')}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* قائمة العملاء مع أجهزتهم */}
                    <div className="bg-[#1A284E]/30 rounded-xl p-4">
                      <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
                        <Monitor className="h-5 w-5 text-orange-400" />
                        {t('إدارة أجهزة العملاء')}
                      </h3>
                      
                      <div className="space-y-3">
                        {tenants.length === 0 ? (
                          <p className="text-center text-gray-400 py-8">{t('لا يوجد عملاء')}</p>
                        ) : (
                          tenants.map(tenant => (
                            <div 
                              key={tenant.id}
                              className="flex items-center justify-between p-4 bg-[#0F1A3A]/50 rounded-lg hover:bg-[#1A284E]/50 transition-colors"
                            >
                              <div className="flex items-center gap-4">
                                <div className={`w-3 h-3 rounded-full ${tenant.is_active ? 'bg-green-500' : 'bg-red-500'}`} />
                                <div>
                                  <h4 className="font-bold">{lang === 'en' ? (tenant.name_en || tenant.name) : (tenant.name || tenant.name_en)}</h4>
                                  <p className="text-sm text-gray-400">{tenant.owner_email}</p>
                                </div>
                              </div>
                              
                              <div className="flex items-center gap-6">
                                {/* عدد الأجهزة */}
                                <div className="text-center">
                                  <p className="text-sm text-gray-400">{t('الأجهزة المستخدمة')}</p>
                                  <p className="font-bold text-lg">
                                    <span className={(tenant.devices_count || 0) >= (tenant.max_devices || 5) ? 'text-red-400' : 'text-green-400'}>
                                      {tenant.devices_count || 0}
                                    </span>
                                    <span className="text-gray-500"> / {tenant.max_devices || 5}</span>
                                  </p>
                                </div>
                                
                                {/* التحكم في الحد الأقصى */}
                                <div className="flex items-center gap-2">
                                  <span className="text-sm text-gray-400">{t('الحد الأقصى')}:</span>
                                  <div className="flex items-center gap-1">
                                    <Button 
                                      variant="outline" 
                                      size="sm" 
                                      className="h-8 w-8 p-0 border-[#2A3A66]"
                                      onClick={() => {
                                        const current = tenant.max_devices || 5;
                                        if (current > 1) updateMaxDevices(tenant.id, current - 1);
                                      }}
                                      disabled={(tenant.max_devices || 5) <= 1}
                                    >
                                      <Minus className="h-4 w-4" />
                                    </Button>
                                    <span className="font-bold text-lg w-10 text-center">{tenant.max_devices || 5}</span>
                                    <Button 
                                      variant="outline" 
                                      size="sm" 
                                      className="h-8 w-8 p-0 border-[#2A3A66]"
                                      onClick={() => updateMaxDevices(tenant.id, (tenant.max_devices || 5) + 1)}
                                    >
                                      <Plus className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>
                                
                                {/* زر عرض الأجهزة */}
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  className="border-orange-500/50 text-orange-400 hover:bg-orange-500/20"
                                  onClick={() => {
                                    setSelectedTenantForDevices(tenant);
                                    setShowDevicesModal(true);
                                  }}
                                  disabled={(tenant.devices_count || 0) === 0}
                                >
                                  <Eye className="h-4 w-4 ml-2" />
                                  {t('عرض الأجهزة')}
                                </Button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* قائمة كل الأجهزة */}
                    {allDevices.length > 0 && (
                      <div className="bg-[#1A284E]/30 rounded-xl p-4">
                        <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
                          <Layers className="h-5 w-5 text-blue-400" />
                          {t('جميع الأجهزة المرخصة')} ({allDevices.length})
                        </h3>
                        
                        <div className="overflow-x-auto">
                          <table className="w-full">
                            <thead>
                              <tr className="border-b border-[#2A3A66]">
                                <th className="text-right py-3 px-4 text-gray-400 font-medium">{t('العميل')}</th>
                                <th className="text-right py-3 px-4 text-gray-400 font-medium">{t('معرف الجهاز')}</th>
                                <th className="text-right py-3 px-4 text-gray-400 font-medium">{t('تاريخ التفعيل')}</th>
                                <th className="text-right py-3 px-4 text-gray-400 font-medium">{t('الحالة')}</th>
                                <th className="text-center py-3 px-4 text-gray-400 font-medium">{t('إجراءات')}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {allDevices.map((device, idx) => (
                                <tr key={idx} className="border-b border-[#2A3A66]/50 hover:bg-[#1A284E]/30">
                                  <td className="py-3 px-4">{device.tenantName}</td>
                                  <td className="py-3 px-4">
                                    <code className="text-xs bg-[#0F1A3A] px-2 py-1 rounded">
                                      {device.device_id?.slice(0, 25)}...
                                    </code>
                                  </td>
                                  <td className="py-3 px-4 text-gray-400">
                                    {device.activated_at ? new Date(device.activated_at).toLocaleDateString('ar-IQ') : '-'}
                                  </td>
                                  <td className="py-3 px-4">
                                    <Badge className={device.is_active ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}>
                                      {device.is_active ? t('نشط') : t('معطل')}
                                    </Badge>
                                  </td>
                                  <td className="py-3 px-4 text-center">
                                    <Button 
                                      variant="ghost" 
                                      size="sm" 
                                      className="text-red-400 hover:text-red-300 hover:bg-red-500/20"
                                      onClick={() => deactivateDevice(device.tenant_id, device.device_id)}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </TabsContent>
              
              {/* لوحة معلومات الاشتراكات */}
              <TabsContent value="subscriptions">
                {loadingDashboard ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
                    <span className="mr-3 text-gray-400">{t('جاري تحميل البيانات...')}</span>
                  </div>
                ) : subscriptionsDashboard ? (
                  <div className="space-y-6">
                    {/* ملخص الاشتراكات */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="bg-gradient-to-br from-green-500/20 to-green-600/10 rounded-xl p-4 border border-green-500/20">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-green-500/20 rounded-lg">
                            <Check className="h-5 w-5 text-green-400" />
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-green-400">{subscriptionsDashboard.summary.active_subscriptions}</p>
                            <p className="text-xs text-gray-400">{t('اشتراك نشط')}</p>
                          </div>
                        </div>
                      </div>
                      
                      <div className="bg-gradient-to-br from-orange-500/20 to-orange-600/10 rounded-xl p-4 border border-orange-500/20">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-orange-500/20 rounded-lg">
                            <Clock className="h-5 w-5 text-orange-400" />
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-orange-400">{subscriptionsDashboard.summary.expiring_soon}</p>
                            <p className="text-xs text-gray-400">{t('قارب على الانتهاء')}</p>
                          </div>
                        </div>
                      </div>
                      
                      <div className="bg-gradient-to-br from-red-500/20 to-red-600/10 rounded-xl p-4 border border-red-500/20">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-red-500/20 rounded-lg">
                            <AlertTriangle className="h-5 w-5 text-red-400" />
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-red-400">{subscriptionsDashboard.summary.already_expired}</p>
                            <p className="text-xs text-gray-400">{t('اشتراك منتهي')}</p>
                          </div>
                        </div>
                      </div>
                      
                      <div className="bg-gradient-to-br from-amber-500/20 to-amber-600/10 rounded-xl p-4 border border-amber-500/20">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-amber-500/20 rounded-lg">
                            <DollarSign className="h-5 w-5 text-amber-400" />
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-amber-400">
                              ${(subscriptionsDashboard.expected_revenue.total_monthly || 0).toLocaleString('en-US')}
                            </p>
                            <p className="text-xs text-gray-400">{t('إيراد شهري متوقع')}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* الاشتراكات القريبة من الانتهاء */}
                      <div className="bg-[#1A284E]/30 rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-4">
                          <Clock className="h-5 w-5 text-orange-400" />
                          <h3 className="font-bold">{t('قريبة من الانتهاء')}</h3>
                          <span className="text-xs text-gray-400">
                            ({t('خلال')} {subscriptionsDashboard.summary.days_before_alert} {t('أيام')})
                          </span>
                        </div>
                        
                        {subscriptionsDashboard.expiring_soon_list.length === 0 ? (
                          <p className="text-center text-gray-500 py-6">{t('لا توجد اشتراكات قريبة من الانتهاء')}</p>
                        ) : (
                          <div className="space-y-2">
                            {subscriptionsDashboard.expiring_soon_list.map((tenant) => (
                              <div key={tenant.id} className="bg-[#0F1A3A]/50 rounded-lg p-3 flex items-center justify-between">
                                <div>
                                  <p className="font-medium">{lang === 'en' ? (tenant.name_en || tenant.name) : (tenant.name || tenant.name_en)}</p>
                                  <p className="text-xs text-gray-400">{tenant.owner_email}</p>
                                </div>
                                <div className="text-left">
                                  <span className={`text-sm px-2 py-1 rounded ${
                                    tenant.days_left <= 3 ? 'bg-red-500/20 text-red-400' : 'bg-orange-500/20 text-orange-400'
                                  }`}>
                                    {tenant.days_left === 0 ? t('ينتهي اليوم!') : `${tenant.days_left} ${t('يوم')}`}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      
                      {/* الاشتراكات المنتهية */}
                      <div className="bg-[#1A284E]/30 rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-4">
                          <AlertTriangle className="h-5 w-5 text-red-400" />
                          <h3 className="font-bold">{t('اشتراكات منتهية')}</h3>
                        </div>
                        
                        {subscriptionsDashboard.expired_list.length === 0 ? (
                          <p className="text-center text-gray-500 py-6">{t('لا توجد اشتراكات منتهية')}</p>
                        ) : (
                          <div className="space-y-2">
                            {subscriptionsDashboard.expired_list.map((tenant) => (
                              <div key={tenant.id} className="bg-[#0F1A3A]/50 rounded-lg p-3 flex items-center justify-between">
                                <div>
                                  <p className="font-medium">{lang === 'en' ? (tenant.name_en || tenant.name) : (tenant.name || tenant.name_en)}</p>
                                  <p className="text-xs text-gray-400">{tenant.owner_email}</p>
                                </div>
                                <div className="text-left">
                                  <span className="text-sm px-2 py-1 rounded bg-red-500/20 text-red-400">
                                    {t('منذ')} {tenant.days_expired} {t('يوم')}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* الإيرادات المتوقعة من التجديدات */}
                    {subscriptionsDashboard.expected_revenue.details.length > 0 && (
                      <div className="bg-gradient-to-br from-green-500/10 to-amber-500/10 rounded-xl p-4 border border-green-500/20">
                        <div className="flex items-center gap-2 mb-4">
                          <TrendingUp className="h-5 w-5 text-green-400" />
                          <h3 className="font-bold">{t('الإيرادات المتوقعة من التجديدات')}</h3>
                          <span className="mr-auto text-xl font-bold text-green-400">
                            ${subscriptionsDashboard.expected_revenue.from_expiring.toLocaleString('en-US')}
                          </span>
                        </div>
                        
                        <div className="space-y-2">
                          {subscriptionsDashboard.expected_revenue.details.map((item, idx) => (
                            <div key={idx} className="bg-[#0F1A3A]/30 rounded-lg p-3 flex items-center justify-between">
                              <div>
                                <p className="font-medium">{item.tenant_name}</p>
                                <p className="text-xs text-gray-400">
                                  {item.subscription_type === 'gold' ? '🥇 ' + t('ذهبية') : 
                                   item.subscription_type === 'silver' ? '🥈 ' + t('فضية') : 
                                   item.subscription_type === 'bronze' ? '🥉 ' + t('برونزية') : 
                                   item.subscription_type === 'demo' ? t('تجريبي') : 
                                   item.subscription_type === 'trial' ? t('فترة تجريبية') : 
                                   t('غير محدد')} - {item.duration_months} {t('شهر')}
                                </p>
                              </div>
                              <span className="text-green-400 font-medium">
                                ${item.expected_amount.toLocaleString('en-US')}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* إحصائيات أنواع الاشتراكات وأسعارها */}
                    <div className="bg-[#1A284E]/30 rounded-xl p-4">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <BarChart3 className="h-5 w-5 text-blue-400" />
                          <h3 className="font-bold">{t('توزيع أنواع الاشتراكات')}</h3>
                        </div>
                        <Button 
                          size="sm" 
                          variant="outline" 
                          onClick={() => setShowPricesModal(true)}
                          className="border-amber-500 text-amber-400 hover:bg-amber-500/20"
                        >
                          <DollarSign className="h-4 w-4 ml-1" />
                          {t('تعديل الأسعار')}
                        </Button>
                      </div>
                      
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {Object.entries(subscriptionsDashboard.subscription_types).map(([type, data]) => {
                          // تحديد اللون والشعار لكل صفة
                          const typeConfig = {
                            gold: { emoji: '🥇', label: t('ذهبية'), bgColor: 'bg-yellow-900/30', textColor: 'text-yellow-400', borderColor: 'border-yellow-600/50' },
                            silver: { emoji: '🥈', label: t('فضية'), bgColor: 'bg-gray-600/30', textColor: 'text-gray-300', borderColor: 'border-gray-500/50' },
                            bronze: { emoji: '🥉', label: t('برونزية'), bgColor: 'bg-amber-900/30', textColor: 'text-amber-400', borderColor: 'border-amber-700/50' },
                            demo: { emoji: '📋', label: t('عرض'), bgColor: 'bg-[#0F1A3A]/30', textColor: 'text-gray-400', borderColor: 'border-[#2A3A66]/50' },
                            trial: { emoji: '⏳', label: t('تجريبي'), bgColor: 'bg-blue-900/30', textColor: 'text-blue-400', borderColor: 'border-blue-600/50' }
                          };
                          const config = typeConfig[type] || { emoji: '❓', label: t('غير محدد'), bgColor: 'bg-[#0F1A3A]/30', textColor: 'text-gray-400', borderColor: 'border-[#2A3A66]/50' };
                          
                          return (
                            <div key={type} className={`${config.bgColor} rounded-lg p-3 text-center border ${config.borderColor}`}>
                              <p className={`text-3xl font-bold ${config.textColor}`}>{config.emoji}</p>
                              <p className={`text-lg font-bold ${config.textColor}`}>{data.count}</p>
                              <p className={`text-sm font-medium ${config.textColor}`}>{config.label}</p>
                              <p className="text-sm text-green-400 mt-1">
                                ${subscriptionsDashboard.subscription_prices[type]?.monthly || 0}/{t('شهر')}
                              </p>
                              <div className="flex justify-center gap-2 mt-2 text-xs">
                                <span className="text-green-400">{data.active} {t('نشط')}</span>
                                <span className="text-red-400">{data.expired} {t('منتهي')}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-center text-gray-400 py-8">{t('لا توجد بيانات')}</p>
                )}
              </TabsContent>
              
              {/* جميع العملاء */}
              <TabsContent value="all">
                <div className="space-y-3">
                  {filteredTenants.length === 0 ? (
                    <p className="text-center text-gray-400 py-8">{t('لا يوجد عملاء')}</p>
                  ) : (
                    filteredTenants.map((tenant) => (
                      <TenantCard key={tenant.id} tenant={tenant} isDemo={tenant.is_demo || tenant.subscription_type === 'demo'} />
                    ))
                  )}
                </div>
              </TabsContent>

              {/* لوحة صحّة أجهزة البصمة */}
              <TabsContent value="biometric">
                <BiometricHealthCard />
              </TabsContent>

              {/* سجل الرسائل المُرسَلة (WhatsApp + Email + Bell) */}
              <TabsContent value="messages">
                <MessagesLogCard />
              </TabsContent>

              {/* 📊 تقارير الورديات المُرسَلة — بدون أرقام مالية (الخصوصية مكفولة للعميل) */}
              <TabsContent value="shift-audit">
                <div className="space-y-4" data-testid="shift-audit-content">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 text-emerald-400">
                      <Calendar className="h-5 w-5" />
                      <span className="font-bold">{t('سجل إرسال تقارير إغلاق الورديات')}</span>
                      <span className="text-xs text-gray-400">
                        🔒 {t('خصوصية: لا تظهر أرقام مالية — فقط حالة الإرسال')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button onClick={exportShiftReportsAuditCsv} variant="outline" size="sm" className="border-emerald-700 text-emerald-300 hover:bg-emerald-900/20" data-testid="shift-audit-csv-btn">
                        ⬇️ {t('تصدير CSV')}
                      </Button>
                      <Button onClick={fetchShiftReportsAudit} variant="outline" size="sm" className="border-[#2A3A66]" data-testid="shift-audit-refresh">
                        <RefreshCw className={`h-4 w-4 ${loadingShiftReportsAudit ? 'animate-spin' : ''}`} />
                      </Button>
                    </div>
                  </div>

                  {/* فلاتر */}
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-2 bg-[#0F1A3B] p-3 rounded border border-[#2A3A66]">
                    <div>
                      <label className="text-xs text-gray-400 block mb-1">{t('العميل')}</label>
                      <select
                        value={shiftAuditFilters.tenant_id}
                        onChange={(e) => setShiftAuditFilters({ ...shiftAuditFilters, tenant_id: e.target.value })}
                        className="w-full bg-[#1A284E] text-white text-sm rounded px-2 py-1 border border-[#2A3A66]"
                        data-testid="shift-audit-tenant-filter"
                      >
                        <option value="">{t('الكل')}</option>
                        {(shiftReportsAudit.tenants || []).map((tn) => (
                          <option key={tn.id} value={tn.id}>{tn.name || tn.id}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-gray-400 block mb-1">{t('الحالة')}</label>
                      <select
                        value={shiftAuditFilters.status}
                        onChange={(e) => setShiftAuditFilters({ ...shiftAuditFilters, status: e.target.value })}
                        className="w-full bg-[#1A284E] text-white text-sm rounded px-2 py-1 border border-[#2A3A66]"
                        data-testid="shift-audit-status-filter"
                      >
                        <option value="">{t('الكل')}</option>
                        <option value="delivered">✅ {t('وصل')}</option>
                        <option value="failed">❌ {t('فشل')}</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-gray-400 block mb-1">{t('من تاريخ')}</label>
                      <input
                        type="date"
                        value={shiftAuditFilters.date_from}
                        onChange={(e) => setShiftAuditFilters({ ...shiftAuditFilters, date_from: e.target.value })}
                        className="w-full bg-[#1A284E] text-white text-sm rounded px-2 py-1 border border-[#2A3A66]"
                        data-testid="shift-audit-datefrom"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-400 block mb-1">{t('إلى تاريخ')}</label>
                      <input
                        type="date"
                        value={shiftAuditFilters.date_to}
                        onChange={(e) => setShiftAuditFilters({ ...shiftAuditFilters, date_to: e.target.value })}
                        className="w-full bg-[#1A284E] text-white text-sm rounded px-2 py-1 border border-[#2A3A66]"
                        data-testid="shift-audit-dateto"
                      />
                    </div>
                    <div className="flex items-end">
                      <Button onClick={fetchShiftReportsAudit} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white" size="sm" data-testid="shift-audit-apply">
                        {t('تطبيق')}
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-[#0F1A3B] rounded p-3 border border-[#2A3A66]">
                      <p className="text-xs text-gray-400">{t('الإجمالي')}</p>
                      <p className="text-2xl font-bold text-white" data-testid="shift-audit-total">
                        {shiftReportsAudit?.summary?.total ?? 0}
                      </p>
                    </div>
                    <div className="bg-[#0F1A3B] rounded p-3 border border-emerald-800">
                      <p className="text-xs text-emerald-400">{t('✅ وصلت')}</p>
                      <p className="text-2xl font-bold text-emerald-300" data-testid="shift-audit-delivered">
                        {shiftReportsAudit?.summary?.delivered ?? 0}
                      </p>
                    </div>
                    <div className="bg-[#0F1A3B] rounded p-3 border border-red-800">
                      <p className="text-xs text-red-400">{t('❌ فشلت')}</p>
                      <p className="text-2xl font-bold text-red-300" data-testid="shift-audit-failed">
                        {shiftReportsAudit?.summary?.failed ?? 0}
                      </p>
                    </div>
                  </div>

                  <div className="bg-[#0F1A3B] rounded border border-[#2A3A66] overflow-hidden">
                    {loadingShiftReportsAudit ? (
                      <p className="text-center text-gray-400 py-8">{t('جار التحميل…')}</p>
                    ) : (shiftReportsAudit?.items?.length || 0) === 0 ? (
                      <p className="text-center text-gray-400 py-8" data-testid="shift-audit-empty">
                        {t('لا توجد تقارير مُرسَلة بعد')}
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-[#1A284E] text-gray-300">
                            <tr>
                              <th className="p-2 text-right">{t('العميل')}</th>
                              <th className="p-2 text-right">{t('الكاشير')}</th>
                              <th className="p-2 text-right">{t('الفرع')}</th>
                              <th className="p-2 text-right">{t('اليوم التشغيلي')}</th>
                              <th className="p-2 text-center">{t('القنوات')}</th>
                              <th className="p-2 text-center">{t('الحالة')}</th>
                              <th className="p-2 text-right">{t('وقت الإرسال')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {shiftReportsAudit.items.map((row, idx) => (
                              <tr key={row.id || idx} className="border-t border-[#2A3A66]/50" data-testid={`shift-audit-row-${idx}`}>
                                <td className="p-2 text-white">{row.tenant_name || row.tenant_id || '—'}</td>
                                <td className="p-2 text-gray-200">{row.cashier_name || '—'}</td>
                                <td className="p-2 text-gray-200">{row.branch_name || '—'}</td>
                                <td className="p-2 text-gray-400 font-mono text-xs">{row.business_date || '—'}</td>
                                <td className="p-2 text-center">
                                  <div className="flex items-center justify-center gap-1 text-xs">
                                    <span title="WhatsApp" className={row.channel_whatsapp ? 'text-emerald-400' : 'text-gray-600'}>📱</span>
                                    <span title="Email" className={row.channel_email ? 'text-emerald-400' : 'text-gray-600'}>✉️</span>
                                    <span title="Bell" className={row.channel_bell ? 'text-emerald-400' : 'text-gray-600'}>🔔</span>
                                  </div>
                                </td>
                                <td className="p-2 text-center">
                                  {row.status === 'delivered' ? (
                                    <span className="text-emerald-400">✅ {t('وصل')}</span>
                                  ) : (
                                    <span className="text-red-400" title={row.error_reason || ''}>
                                      ❌ {t('فشل')}
                                      {row.error_reason && <span className="text-xs text-gray-500 block">{row.error_reason}</span>}
                                    </span>
                                  )}
                                </td>
                                <td className="p-2 text-gray-400 font-mono text-xs">
                                  {row.sent_at ? new Date(row.sent_at).toLocaleString('ar-IQ') : '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </TabsContent>

              {/* السجل الأمني — خاص بمالك النظام الأعلى */}
              <TabsContent value="security">
                <div className="space-y-4" data-testid="security-log-content">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-red-400">
                      <Shield className="h-5 w-5" />
                      <span className="font-bold">{t('السجل الأمني وإدارة العملاء')}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button onClick={fetchIpBans} variant="outline" size="sm" className="border-red-500/40 text-red-300 hover:bg-red-500/10" data-testid="ip-bans-refresh">
                        🛡 {t('IPs المحظورة')}
                      </Button>
                      <Button onClick={fetchSecurityLog} variant="outline" size="sm" className="border-[#2A3A66]" data-testid="security-log-refresh">
                        <RefreshCw className={`h-4 w-4 ${loadingSecurityLog ? 'animate-spin' : ''}`} />
                      </Button>
                    </div>
                  </div>
                  
                  {/* 🛡️ لوحة إدارة IPs المحظورة */}
                  {(ipBans.permanent_bans.length > 0 || ipBans.temporary_blocks.length > 0 || loadingIpBans) && (
                    <div className="rounded-lg p-4 bg-red-950/30 border border-red-700/40" data-testid="ip-bans-panel">
                      <div className="flex items-center justify-between mb-3">
                        <p className="font-bold text-red-300 flex items-center gap-2">
                          🛡 {t('العناوين IP المحظورة')}
                          <span className="text-xs bg-red-800/40 px-2 py-0.5 rounded">
                            {t('دائم')}: {ipBans.permanent_bans.length} | {t('مؤقت')}: {ipBans.temporary_blocks.length}
                          </span>
                        </p>
                      </div>
                      
                      {ipBans.permanent_bans.length > 0 && (
                        <div className="mb-3">
                          <p className="text-xs text-red-200 mb-2">{t('محظور دائم — يحتاج فك يدوي')}:</p>
                          <div className="space-y-1">
                            {ipBans.permanent_bans.map((b, i) => (
                              <div key={i} className="flex items-center justify-between bg-[#070E22]/60 rounded p-2 text-sm" data-testid={`perm-ban-${i}`}>
                                <div>
                                  <span className="font-mono text-red-300">{b.ip}</span>
                                  <span className="text-gray-400 text-xs mr-2">{b.reason || '-'}</span>
                                </div>
                                <Button size="sm" variant="destructive" onClick={() => unbanIp(b.ip)} data-testid={`unban-perm-${i}`}>
                                  🔓 {t('فك الحظر')}
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {ipBans.temporary_blocks.length > 0 && (
                        <div>
                          <p className="text-xs text-amber-200 mb-2">{t('مجمّد مؤقتاً 24 ساعة')}:</p>
                          <div className="space-y-1">
                            {ipBans.temporary_blocks.map((b, i) => (
                              <div key={i} className="flex items-center justify-between bg-[#070E22]/60 rounded p-2 text-sm" data-testid={`temp-block-${i}`}>
                                <div>
                                  <span className="font-mono text-amber-300">{b.ip}</span>
                                  <span className="text-gray-400 text-xs mr-2">
                                    {b.action} — {t('باقٍ')} {Math.floor(b.remaining_hours)}h {Math.floor((b.remaining_seconds % 3600) / 60)}m
                                  </span>
                                </div>
                                <Button size="sm" variant="outline" onClick={() => unbanIp(b.ip)} className="border-amber-500/50 text-amber-300 hover:bg-amber-500/10" data-testid={`unban-temp-${i}`}>
                                  🔓 {t('إلغاء التجميد')}
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {ipBans.permanent_bans.length === 0 && ipBans.temporary_blocks.length === 0 && !loadingIpBans && (
                        <p className="text-center text-emerald-400 text-sm py-2">✅ {t('لا يوجد أي IP محظور حالياً')}</p>
                      )}
                    </div>
                  )}

                  {/* لوحة تنشيط التحقق الإلزامي */}
                  <div className={`rounded-lg p-4 border ${securityStatus?.two_fa_enabled ? 'bg-green-950/40 border-green-600/40' : 'bg-[#0F1A3A]/60 border-amber-600/40'}`} data-testid="two-fa-activation-panel">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex-1 min-w-[240px]">
                        <p className="font-bold text-white flex items-center gap-2">
                          <ShieldCheck className={`h-5 w-5 ${securityStatus?.two_fa_enabled ? 'text-green-400' : 'text-amber-400'}`} />
                          {t('التحقق الإلزامي بخطوتين')}
                          <span className={`text-xs px-2 py-0.5 rounded ${securityStatus?.two_fa_enabled ? 'bg-green-600/30 text-green-300' : 'bg-gray-600/30 text-gray-300'}`}>
                            {securityStatus?.two_fa_enabled ? t('مُفعّل') : t('غير مُفعّل')}
                          </span>
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                          {securityStatus?.two_fa_enabled
                            ? t('الحماية فعّالة — كل جهاز جديد يتطلب رمز تحقق. عند الإيقاف يعود الدخول العادي.')
                            : t('عند التنشيط سيُطلب رمز تحقق من كل مستخدم/سائق/عميل عند الدخول من جهاز جديد، وسيتم إخراج الجميع فوراً للتحقق من جديد.')}
                        </p>
                        {!securityStatus?.two_fa_enabled && readiness2fa && (
                          <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                            {readiness2fa.drivers_without_phone?.length > 0 && (
                              <span className="px-2 py-1 rounded bg-rose-600/25 text-rose-300" data-testid="readiness-drivers-warning">
                                ⚠️ {readiness2fa.drivers_without_phone.length} {t('سائق بلا رقم هاتف')}
                              </span>
                            )}
                            {readiness2fa.users_without_phone?.length > 0 && (
                              <span className="px-2 py-1 rounded bg-amber-600/25 text-amber-300">
                                {readiness2fa.users_without_phone.length} {t('مستخدم سيستلم عبر البريد')}
                              </span>
                            )}
                            {readiness2fa.users_without_any_contact?.length > 0 && (
                              <span className="px-2 py-1 rounded bg-rose-600/25 text-rose-300">
                                ⚠️ {readiness2fa.users_without_any_contact.length} {t('مستخدم بلا بيانات اتصال')}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <Button
                        onClick={() => handleToggle2FA(!securityStatus?.two_fa_enabled)}
                        disabled={toggling2fa}
                        className={`gap-1 ${securityStatus?.two_fa_enabled ? 'bg-gray-600 hover:bg-gray-500' : 'bg-green-600 hover:bg-green-500'} text-white`}
                        data-testid="toggle-2fa-btn"
                      >
                        {toggling2fa ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                        {securityStatus?.two_fa_enabled ? t('إيقاف التحقق') : t('تنشيط التحقق الآن')}
                      </Button>
                    </div>
                  </div>

                  {/* ربط الواتساب المجاني */}
                  <div className="rounded-lg p-4 border bg-[#0F1A3A]/60 border-[#2A3A66]" data-testid="whatsapp-link-panel">
                    <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                      <p className="font-bold text-white flex items-center gap-2">
                        <i className="fa-brands fa-whatsapp text-green-400" />
                        {t('واتساب مجاني (إرسال الرموز من رقمك)')}
                        <span className={`text-xs px-2 py-0.5 rounded ${waStatus?.connected ? 'bg-green-600/30 text-green-300' : 'bg-amber-600/30 text-amber-300'}`}>
                          {waStatus?.connected ? t('مرتبط') : t('غير مرتبط')}
                        </span>
                      </p>
                      <div className="flex gap-2">
                        <Button onClick={fetchWaStatus} variant="outline" size="sm" className="border-[#2A3A66]" data-testid="wa-refresh-btn">
                          <RefreshCw className="h-4 w-4" />
                        </Button>
                        {!waStatus?.connected && (
                          <Button
                            onClick={handleWaRegenerate}
                            disabled={waBusy}
                            size="sm"
                            className="bg-amber-600 hover:bg-amber-500 text-white gap-1"
                            data-testid="wa-regenerate-qr-btn"
                            title={t('إعادة توليد رمز QR فوراً')}
                          >
                            {waBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                            {t('توليد رمز جديد')}
                          </Button>
                        )}
                        <Button
                          onClick={handleWaReset}
                          disabled={waBusy}
                          size="sm"
                          variant="outline"
                          className="border-orange-500 text-orange-400 hover:bg-orange-500/20 gap-1"
                          data-testid="wa-reset-session-btn"
                          title={t('تصفير الجلسة الحالية لتتمكن من ربط أي رقم جديد')}
                        >
                          {waBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <i className="fa-solid fa-rotate-right" />}
                          {t('تغيير الرقم')}
                        </Button>
                        {waStatus?.connected && (
                          <>
                            <Button onClick={handleWaTest} disabled={waBusy} size="sm" className="bg-green-600 hover:bg-green-500 text-white" data-testid="wa-test-btn">
                              {t('إرسال تجربة')}
                            </Button>
                            <Button onClick={handleWaLogout} disabled={waBusy} size="sm" variant="destructive" data-testid="wa-logout-btn">
                              {t('فك الربط')}
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                    {!waStatus?.connected && (
                      <div className="flex flex-col sm:flex-row items-center gap-4">
                        <div className="bg-white rounded-lg p-2 shrink-0" style={{ width: 200, height: 200 }} data-testid="wa-qr">
                          {waStatus?.qr ? (
                            <img src={waStatus.qr} alt="WhatsApp QR" className="w-full h-full" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">{t('جاري التحضير...')}</div>
                          )}
                        </div>
                        <div className="text-sm text-gray-300 space-y-1 text-right">
                          <p className="font-bold text-white">{t('كيف تربط رقمك؟')}</p>
                          <p>١) افتح واتساب في هاتفك ({'07707775910'})</p>
                          <p>٢) الإعدادات ← <b>الأجهزة المرتبطة</b> ← <b>ربط جهاز</b></p>
                          <p>٣) امسح رمز QR الظاهر هنا.</p>
                          <p className="text-amber-300 text-xs mt-2">{t('الرمز يتحدّث تلقائياً. أبقِ هاتفك متصلاً بالإنترنت.')}</p>
                        </div>
                      </div>
                    )}
                    {/* بديل: الربط برقم الهاتف (بلا مسح QR) */}
                    {!waStatus?.connected && (
                      <div className="mt-4 pt-4 border-t border-[#2A3A66]/60" data-testid="wa-pair-panel">
                        <p className="font-bold text-white text-sm mb-1 flex items-center gap-2">
                          <i className="fa-solid fa-mobile-screen-button text-green-400" />
                          {t('أو اربط برقم الهاتف (بدون مسح QR)')}
                        </p>
                        <p className="text-xs text-gray-400 mb-2">
                          {t('أدخل رقم واتساب المالك، اضغط «احصل على رمز الربط»، ثم في واتساب: الأجهزة المرتبطة ← ربط جهاز ← «ربط برقم الهاتف بدلاً من ذلك» ← أدخل الرمز الظاهر.')}
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                          <Input
                            value={waPairPhone}
                            onChange={(e) => setWaPairPhone(e.target.value)}
                            placeholder="07701234567"
                            dir="ltr"
                            className="bg-[#070E22] border-[#2A3A66] text-white max-w-[220px]"
                            data-testid="wa-pair-phone-input"
                          />
                          <Button
                            onClick={handleWaPair}
                            disabled={waPairBusy}
                            size="sm"
                            className="bg-green-600 hover:bg-green-500 text-white"
                            data-testid="wa-pair-btn"
                          >
                            {waPairBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : t('احصل على رمز الربط')}
                          </Button>
                        </div>
                        {waPairCode && (
                          <div className="mt-3 inline-flex items-center gap-2 bg-green-950/40 border border-green-700/50 rounded-lg px-4 py-2" data-testid="wa-pair-code">
                            <span className="text-xs text-green-300">{t('رمز الربط')}:</span>
                            <span className="text-2xl font-black tracking-[0.3em] text-green-300" dir="ltr">{waPairCode}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 📱 سجل رسائل الواتساب المُرسَلة من النظام */}
                  <div className="bg-[#0F1A3A]/60 border border-[#2A3A66] rounded-lg p-4 space-y-3" data-testid="wa-messages-log-panel">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-emerald-300 flex items-center gap-2">
                        <MessageSquare className="h-4 w-4" />
                        {t('سجل رسائل الواتساب المُرسَلة')}
                      </h4>
                      <div className="flex items-center gap-2">
                        <Button onClick={fetchWaMessages} disabled={waMessagesLoading} variant="outline" size="sm" className="border-[#2A3A66]" data-testid="wa-messages-refresh-btn">
                          {waMessagesLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="bg-[#1A284E]/60 rounded-md p-2">
                        <p className="text-xs text-gray-400">{t('المجموع')}</p>
                        <p className="text-lg font-bold text-white">{waMessagesCounts.total}</p>
                      </div>
                      <div className="bg-emerald-900/40 rounded-md p-2 border border-emerald-700/40">
                        <p className="text-xs text-emerald-400">{t('نجحت')}</p>
                        <p className="text-lg font-bold text-emerald-300">{waMessagesCounts.sent}</p>
                      </div>
                      <div className="bg-rose-900/40 rounded-md p-2 border border-rose-700/40">
                        <p className="text-xs text-rose-400">{t('فشلت')}</p>
                        <p className="text-lg font-bold text-rose-300">{waMessagesCounts.failed}</p>
                      </div>
                    </div>

                    <div className="flex gap-2 flex-wrap">
                      <select
                        value={waMessagesFilter.status}
                        onChange={(e) => setWaMessagesFilter({ ...waMessagesFilter, status: e.target.value })}
                        className="text-xs bg-[#1A284E] text-white rounded px-2 py-1 border border-[#2A3A66]"
                        data-testid="wa-messages-status-filter"
                      >
                        <option value="">{t('كل الحالات')}</option>
                        <option value="sent">{t('نجحت فقط')}</option>
                        <option value="failed">{t('فشلت فقط')}</option>
                      </select>
                      <select
                        value={waMessagesFilter.purpose}
                        onChange={(e) => setWaMessagesFilter({ ...waMessagesFilter, purpose: e.target.value })}
                        className="text-xs bg-[#1A284E] text-white rounded px-2 py-1 border border-[#2A3A66]"
                        data-testid="wa-messages-purpose-filter"
                      >
                        <option value="">{t('كل الأنواع')}</option>
                        <option value="otp">OTP - {t('رمز تحقق')}</option>
                        <option value="test">{t('اختبار')}</option>
                        <option value="forgotten_shift">{t('وردية منسية')}</option>
                        <option value="owner_shift">{t('تنبيه مالك - وردية')}</option>
                        <option value="owner_security">{t('تنبيه مالك - أمن')}</option>
                        <option value="other">{t('أخرى')}</option>
                      </select>
                      <Button onClick={fetchWaMessages} size="sm" className="text-xs bg-blue-600 hover:bg-blue-500" data-testid="wa-messages-apply-filter-btn">
                        {t('تطبيق')}
                      </Button>
                    </div>

                    <div className="max-h-64 overflow-y-auto space-y-1.5">
                      {waMessages.length === 0 ? (
                        <p className="text-center text-gray-400 text-xs py-6">{t('لا توجد رسائل بعد. اضغط تحديث بعد إرسال أي رمز.')}</p>
                      ) : (
                        waMessages.map((m) => (
                          <div
                            key={m.id}
                            className={`text-xs p-2 rounded-md border ${m.status === 'sent' ? 'bg-emerald-950/30 border-emerald-800/40' : 'bg-rose-950/30 border-rose-800/40'}`}
                            data-testid={`wa-message-row-${m.id}`}
                          >
                            <div className="flex items-center justify-between mb-0.5">
                              <span className="font-mono text-gray-300">{m.phone}</span>
                              <span className={m.status === 'sent' ? 'text-emerald-400' : 'text-rose-400'}>
                                {m.status === 'sent' ? '✅' : '❌'} {m.status === 'sent' ? t('أُرسِلت') : t('فشلت')}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-gray-400">
                              <span className="bg-slate-800 px-1.5 py-0.5 rounded">{m.purpose}</span>
                              <span>{new Date(m.sent_at).toLocaleString('ar', { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })}</span>
                            </div>
                            {m.error && <p className="text-[10px] text-rose-300 mt-1 truncate">{m.error}</p>}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* حالة تكاملات الأمان + المصادقة الثنائية */}
                  <div className="bg-[#0F1A3A]/60 border border-[#2A3A66] rounded-lg p-3" data-testid="security-status-bar">
                    <div className="flex flex-wrap items-center gap-2 justify-between">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className={`px-2 py-1 rounded ${securityStatus?.email_configured ? 'bg-green-600/25 text-green-300' : 'bg-amber-600/25 text-amber-300'}`}>
                          {t('البريد')}: {securityStatus?.email_configured ? t('مفعّل') : t('غير مفعّل')}
                        </span>
                        <span className={`px-2 py-1 rounded ${securityStatus?.twilio_configured ? 'bg-green-600/25 text-green-300' : 'bg-amber-600/25 text-amber-300'}`}>
                          {t('واتساب/SMS')}: {securityStatus?.twilio_configured ? t('مفعّل') : t('بانتظار المفاتيح')}
                        </span>
                        <span className="px-2 py-1 rounded bg-[#1A284E]/60 text-gray-300">
                          {t('أجهزة موثوقة')}: {securityStatus?.trusted_devices ?? '—'}
                        </span>
                        <span className="px-2 py-1 rounded bg-[#1A284E]/60 text-gray-300">
                          {t('حظر بعد')} {securityStatus?.max_login_fails ?? 5} {t('محاولات')}
                        </span>
                      </div>
                      <Button
                        onClick={handlePurgeDummyData}
                        disabled={purging}
                        size="sm"
                        className="bg-rose-600 hover:bg-rose-500 text-white gap-1"
                        data-testid="purge-dummy-data-btn"
                      >
                        {purging ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                        {t('حذف البيانات الوهمية')}
                      </Button>
                    </div>
                  </div>

                  {/* بطاقات الملخص */}
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <div className="bg-[#0F1A3A]/60 border border-[#2A3A66] rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-400">{t('إجمالي العملاء')}</p>
                      <p className="text-2xl font-bold text-white">{securityLog?.summary?.total ?? '—'}</p>
                    </div>
                    <div className="bg-green-900/30 border border-green-700/50 rounded-lg p-3 text-center">
                      <p className="text-xs text-green-300">{t('نشط')}</p>
                      <p className="text-2xl font-bold text-green-400">{securityLog?.summary?.active ?? '—'}</p>
                    </div>
                    <div className="bg-red-900/30 border border-red-700/50 rounded-lg p-3 text-center">
                      <p className="text-xs text-red-300">{t('معطّل')}</p>
                      <p className="text-2xl font-bold text-red-400">{securityLog?.summary?.disabled ?? '—'}</p>
                    </div>
                    <div className="bg-amber-900/30 border border-amber-700/50 rounded-lg p-3 text-center">
                      <p className="text-xs text-amber-300">{t('اشتراك ينتهي قريباً')}</p>
                      <p className="text-2xl font-bold text-amber-400">{securityLog?.summary?.expiring_soon ?? '—'}</p>
                    </div>
                    <div className="bg-rose-900/40 border border-rose-700/50 rounded-lg p-3 text-center">
                      <p className="text-xs text-rose-300">{t('اشتراك منتهٍ')}</p>
                      <p className="text-2xl font-bold text-rose-400">{securityLog?.summary?.expired ?? '—'}</p>
                    </div>
                  </div>

                  {/* تنبيهات الاشتراك */}
                  {((securityLog?.expired?.length || 0) + (securityLog?.expiring_soon?.length || 0)) > 0 && (
                    <div className="bg-[#0F1A3A]/50 border border-[#2A3A66] rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-2 text-amber-400">
                        <AlertTriangle className="h-4 w-4" />
                        <span className="font-bold text-sm">{t('تنبيهات الاشتراك')}</span>
                      </div>
                      <div className="space-y-2">
                        {(securityLog?.expired || []).map((s) => (
                          <div key={s.id} className="flex items-center justify-between bg-rose-950/40 border border-rose-800/50 rounded px-3 py-2" data-testid={`sub-expired-${s.id}`}>
                            <span className="text-sm text-white">{s.name}</span>
                            <Badge className="bg-rose-600 text-white text-[11px]">{t('منتهٍ منذ')} {Math.abs(s.days_left)} {t('يوم')}</Badge>
                          </div>
                        ))}
                        {(securityLog?.expiring_soon || []).map((s) => (
                          <div key={s.id} className="flex items-center justify-between bg-amber-950/40 border border-amber-800/50 rounded px-3 py-2" data-testid={`sub-expiring-${s.id}`}>
                            <span className="text-sm text-white">{s.name}</span>
                            <Badge className="bg-amber-600 text-white text-[11px]">{t('متبقٍّ')} {s.days_left} {t('يوم')}</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* سجل أحداث الأمان */}
                  <div className="bg-[#0F1A3A]/50 border border-[#2A3A66] rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-2 text-gray-300">
                      <Activity className="h-4 w-4" />
                      <span className="font-bold text-sm">{t('أحداث الأمان (دخول / خروج / انتحال)')}</span>
                    </div>
                    {loadingSecurityLog ? (
                      <div className="text-center py-6"><RefreshCw className="h-5 w-5 animate-spin mx-auto text-gray-400" /></div>
                    ) : (securityLog?.events?.length || 0) === 0 ? (
                      <p className="text-center text-gray-500 py-6 text-sm">{t('لا توجد أحداث أمان')}</p>
                    ) : (
                      <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
                        {blockedIps.length > 0 && (
                          <div className="mb-3 p-3 rounded-lg bg-red-950/40 border border-red-800/60" data-testid="blocked-ips-section">
                            <p className="text-xs font-bold text-red-300 mb-2 flex items-center gap-1">
                              <Ban className="h-4 w-4" /> {t('العناوين المحظورة')} ({blockedIps.length})
                            </p>
                            <div className="space-y-1">
                              {blockedIps.map((b, i) => (
                                <div key={b.ip || i} className="flex items-center justify-between gap-2 text-[11px]" data-testid={`blocked-ip-row-${i}`}>
                                  <div className="min-w-0">
                                    <span className="font-mono text-amber-400">IP {b.ip}</span>
                                    {b.auto ? <span className="ml-2 text-[9px] bg-red-600/30 text-red-300 px-1.5 py-0.5 rounded">{t('تلقائي')}</span> : null}
                                    {b.reason ? <p className="text-[10px] text-gray-400 truncate">{b.reason}</p> : null}
                                  </div>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleUnblockIp(b.ip)}
                                    className="h-6 px-2 text-[10px] border-gray-500 text-gray-300 hover:bg-gray-600/20 shrink-0"
                                    data-testid={`unblock-ip-btn-${i}`}
                                  >
                                    {t('إلغاء الحظر')}
                                  </Button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {securityLog.events.map((ev, idx) => {
                          const type = ev.event_type || ev.event;
                          const isSecurity = typeof type === 'string' && type.startsWith('security.');
                          const isRate = type === 'security.rate_limited';
                          const icon = type === 'login' ? <LogIn className="h-4 w-4 text-green-400" />
                            : type === 'logout' ? <LogOut className="h-4 w-4 text-gray-400" />
                            : type === 'impersonation' ? <ShieldAlert className="h-4 w-4 text-amber-400" />
                            : isSecurity ? <ShieldAlert className="h-4 w-4 text-red-500" />
                            : <Activity className="h-4 w-4 text-blue-400" />;
                          const label = type === 'login' ? t('تسجيل دخول')
                            : type === 'logout' ? t('تسجيل خروج')
                            : type === 'impersonation' ? t('انتحال هوية')
                            : isRate ? t('محاولة حقن/إساءة مرفوضة (تجاوز المعدّل 429)')
                            : type === 'security.forbidden' ? t('محاولة وصول/كتابة ممنوعة (403)')
                            : (type || '—');
                          const ip = ev.ip || ev.ip_address;
                          const reqPath = ev.path || ev.details?.path;
                          const reqMethod = ev.method || ev.details?.method;
                          return (
                            <div key={ev.id || idx} className={`flex items-center justify-between gap-2 ${isSecurity ? 'bg-red-950/30 border-red-800/50' : 'bg-[#070E22]/40 border-[#2A3A66]/50'} border rounded px-3 py-2`} data-testid={`security-event-${idx}`}>
                              <div className="flex items-center gap-2 min-w-0">
                                {icon}
                                <div className="min-w-0">
                                  <p className={`text-sm truncate ${isSecurity ? 'text-red-200' : 'text-white'}`}>
                                    <span className="font-bold">{label}</span>
                                    {(ev.user_name || ev.user_email) ? <> — {ev.user_name || ev.user_email}</> : null}
                                    {(ev.user_role || ev.role) ? <span className="text-gray-400"> ({ev.user_role || ev.role})</span> : null}
                                  </p>
                                  <p className="text-[11px] text-gray-500 truncate">
                                    {ip ? <span className="text-amber-400 font-mono" data-testid={`security-event-ip-${idx}`}>IP {ip}</span> : null}
                                    {reqMethod && reqPath ? <span className="ml-2 font-mono">{reqMethod} {reqPath}</span> : null}
                                    {!ip && !reqPath ? <>{t('العميل')}: {ev.tenant_name}</> : null}
                                  </p>
                                </div>
                              </div>
                              <div className="shrink-0 flex flex-col items-end gap-1">
                                <span className="text-[11px] text-gray-500 flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {ev.created_at ? String(ev.created_at).slice(0, 16).replace('T', ' ') : ''}
                                </span>
                                {ip ? (
                                  blockedIps.some(b => b.ip === ip) ? (
                                    <span className="text-[10px] text-red-400 font-bold flex items-center gap-1" data-testid={`security-event-blocked-${idx}`}>
                                      <Ban className="h-3 w-3" /> {t('محظور')}
                                    </span>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => handleBlockIp(ip)}
                                      className="h-6 px-2 text-[10px] gap-1 border-red-600 text-red-400 hover:bg-red-600/20"
                                      data-testid={`block-ip-btn-${idx}`}
                                    >
                                      <Ban className="h-3 w-3" /> {t('حظر هذا الـ IP')}
                                    </Button>
                                  )
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </TabsContent>

            </Tabs>
          </CardContent>
        </Card>
      </main>

      {/* Modal: إنشاء عميل جديد */}
      <Dialog open={showNewTenant} onOpenChange={setShowNewTenant}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl">{t('إنشاء عميل جديد')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* اختيار نوع الحساب — 3 أنواع (تجريبي / عميل فعال / مؤسسة) */}
            <div className="space-y-2">
              <Label className="text-base font-medium">{t('نوع الحساب')} *</Label>
              <div className="grid grid-cols-3 gap-3">
                {/* 1️⃣ حساب تجريبي = الافتراضي */}
                <Button
                  type="button"
                  variant="outline"
                  className={`h-24 flex flex-col items-center justify-center gap-2 ${
                    newTenantForm.account_tier === 'trial'
                      ? 'bg-yellow-600 hover:bg-yellow-700 border-yellow-500 text-white'
                      : 'border-[#2A3A66] hover:bg-[#1A284E]'
                  }`}
                  onClick={() => setNewTenantForm({
                    ...newTenantForm,
                    account_tier: 'trial',
                    is_demo: true,
                    subscription_type: 'trial',
                  })}
                  data-testid="account-type-trial-btn"
                >
                  <Play className="h-6 w-6" />
                  <span className="text-sm font-semibold">{t('تجريبي')}</span>
                  <span className="text-[10px] opacity-80">{t('14 يوم مجاناً')}</span>
                </Button>

                {/* 2️⃣ عميل فعال (مشترك) */}
                <Button
                  type="button"
                  variant="outline"
                  className={`h-24 flex flex-col items-center justify-center gap-2 ${
                    newTenantForm.account_tier === 'customer'
                      ? 'bg-green-600 hover:bg-green-700 border-green-500 text-white'
                      : 'border-[#2A3A66] hover:bg-[#1A284E]'
                  }`}
                  onClick={() => setNewTenantForm({
                    ...newTenantForm,
                    account_tier: 'customer',
                    is_demo: false,
                    subscription_type: 'basic',
                  })}
                  data-testid="account-type-customer-btn"
                >
                  <Building2 className="h-6 w-6" />
                  <span className="text-sm font-semibold">{t('عميل فعال')}</span>
                  <span className="text-[10px] opacity-80">{t('اشتراك مدفوع')}</span>
                </Button>

                {/* 3️⃣ مؤسسة — صلاحيات موسعة */}
                <Button
                  type="button"
                  variant="outline"
                  className={`h-24 flex flex-col items-center justify-center gap-2 ${
                    newTenantForm.account_tier === 'enterprise'
                      ? 'bg-amber-600 hover:bg-amber-700 border-amber-500 text-white'
                      : 'border-[#2A3A66] hover:bg-[#1A284E]'
                  }`}
                  onClick={() => setNewTenantForm({
                    ...newTenantForm,
                    account_tier: 'enterprise',
                    is_demo: false,
                    subscription_type: 'enterprise',
                  })}
                  data-testid="account-type-enterprise-btn"
                >
                  <Crown className="h-6 w-6" />
                  <span className="text-sm font-semibold">{t('مؤسسة')}</span>
                  <span className="text-[10px] opacity-80">{t('صلاحيات موسعة')}</span>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('اسم المطعم')} *</Label>
                <Input
                  placeholder={t('مثال: مطعم السعادة')}
                  value={newTenantForm.name}
                  onChange={(e) => setNewTenantForm({...newTenantForm, name: e.target.value})}
                  className="bg-[#1A284E]/50 border-[#2A3A66]"
                  data-testid="new-tenant-name-input"
                />
                />
              </div>
              <div className="space-y-2">
                <Label>{t('المعرف (Slug)')} *</Label>
                <Input
                  placeholder="saada-restaurant"
                  value={newTenantForm.slug}
                  onChange={(e) => setNewTenantForm({...newTenantForm, slug: e.target.value.toLowerCase().replace(/\s+/g, '-')})}
                  className="bg-[#1A284E]/50 border-[#2A3A66]"
                  dir="ltr"
                />
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('اسم المالك')} *</Label>
                <Input
                  placeholder={t('مثال: أحمد محمد')}
                  value={newTenantForm.owner_name}
                  onChange={(e) => setNewTenantForm({...newTenantForm, owner_name: e.target.value})}
                  className="bg-[#1A284E]/50 border-[#2A3A66]"
                />
              </div>
              <div className="space-y-2">
                <Label>{t('البريد الإلكتروني')} *</Label>
                <Input
                  type="email"
                  placeholder="example@email.com"
                  value={newTenantForm.owner_email}
                  onChange={(e) => setNewTenantForm({...newTenantForm, owner_email: e.target.value})}
                  className="bg-[#1A284E]/50 border-[#2A3A66]"
                  dir="ltr"
                />
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('رقم الهاتف')}</Label>
                <PhoneCountryInput
                  value={newTenantForm.owner_phone}
                  onChange={(val) => setNewTenantForm({...newTenantForm, owner_phone: val})}
                  testId="new-tenant-phone"
                />
              </div>
              <div className="space-y-2">
                <Label>{t('كلمة مرور المالك')} <span className="text-xs text-gray-400">({t('اختياري — تُرسَل كما هي')})</span></Label>
                <Input
                  type="text"
                  value={newTenantForm.owner_password}
                  onChange={(e) => setNewTenantForm({...newTenantForm, owner_password: e.target.value})}
                  placeholder={t('اتركها فارغة لكلمة افتراضية')}
                  className="bg-[#1A284E]/50 border-[#2A3A66]"
                  data-testid="new-tenant-owner-password"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('نوع الاشتراك')}</Label>
                <Select 
                  value={newTenantForm.subscription_type} 
                  onValueChange={(v) => setNewTenantForm({...newTenantForm, subscription_type: v})}
                >
                  <SelectTrigger className="bg-[#1A284E]/50 border-[#2A3A66]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="demo">{t('تجريبي')}</SelectItem>
                    <SelectItem value="trial">{t('فترة تجريبية')}</SelectItem>
                    <SelectItem value="bronze">🥉 {t('برونزية')}</SelectItem>
                    <SelectItem value="silver">🥈 {t('فضية')}</SelectItem>
                    <SelectItem value="gold">🥇 {t('ذهبية')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            {/* حقل مدة الاشتراك - يظهر فقط للاشتراكات غير التجريبية */}
            {newTenantForm.subscription_type !== 'trial' && newTenantForm.subscription_type !== 'demo' && (
              <div className="space-y-2">
                <Label>{t('مدة الاشتراك')}</Label>
                <Select 
                  value={String(newTenantForm.subscription_duration)} 
                  onValueChange={(v) => setNewTenantForm({...newTenantForm, subscription_duration: parseInt(v)})}
                >
                  <SelectTrigger className="bg-[#1A284E]/50 border-[#2A3A66]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#0F1A3A] border-[#2A3A66]">
                    <SelectItem value="1">{t('شهر واحد')}</SelectItem>
                    <SelectItem value="3">{t('3 أشهر')}</SelectItem>
                    <SelectItem value="6">{t('6 أشهر')}</SelectItem>
                    <SelectItem value="12">{t('سنة كاملة')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            
            {/* ⭐ نوع النشاط — يظهر في رسائل الواتساب "🍽️ اسم العميل — مطعم" */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                {t('نوع النشاط')} *
                <span className="text-xs text-amber-300/80">({t('يظهر في رسائل الواتساب والتقارير')})</span>
              </Label>
              <Select
                value={newTenantForm.activity_type || 'restaurant'}
                onValueChange={(v) => setNewTenantForm({...newTenantForm, activity_type: v})}
              >
                <SelectTrigger className="bg-[#1A284E]/50 border-[#2A3A66]" data-testid="new-tenant-activity-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#0F1A3A] border-[#2A3A66] max-h-80">
                  <SelectItem value="restaurant">🍽️ {t('مطعم')}</SelectItem>
                  <SelectItem value="cafe">☕ {t('كافيه')}</SelectItem>
                  <SelectItem value="salon">💈 {t('صالون')}</SelectItem>
                  <SelectItem value="beauty">💅 {t('مركز تجميل')}</SelectItem>
                  <SelectItem value="clinic">🏥 {t('عيادة')}</SelectItem>
                  <SelectItem value="pharmacy">💊 {t('صيدلية')}</SelectItem>
                  <SelectItem value="supermarket">🛒 {t('سوبرماركت')}</SelectItem>
                  <SelectItem value="grocery">🛍️ {t('بقالة')}</SelectItem>
                  <SelectItem value="bakery">🥐 {t('مخبز')}</SelectItem>
                  <SelectItem value="sweets">🍰 {t('حلويات')}</SelectItem>
                  <SelectItem value="juice">🥤 {t('عصائر')}</SelectItem>
                  <SelectItem value="butchery">🥩 {t('ملحمة')}</SelectItem>
                  <SelectItem value="hotel">🏨 {t('فندق')}</SelectItem>
                  <SelectItem value="gym">🏋️ {t('صالة رياضية')}</SelectItem>
                  <SelectItem value="laundry">🧺 {t('مغسلة')}</SelectItem>
                  <SelectItem value="retail">🛍️ {t('متجر')}</SelectItem>
                  <SelectItem value="service">🛠️ {t('خدمات')}</SelectItem>
                  <SelectItem value="workshop">🔧 {t('ورشة')}</SelectItem>
                  <SelectItem value="company">🏢 {t('شركة')}</SelectItem>
                  <SelectItem value="office">🏢 {t('مكتب')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* ⭐ حدود المؤسسة — تظهر فقط عند اختيار "مؤسسة" */}
            {newTenantForm.account_tier === 'enterprise' && (
              <div className="space-y-3 p-4 border border-amber-500/40 rounded-lg bg-amber-500/5">
                <div className="flex items-center gap-2 pb-1 border-b border-amber-500/30">
                  <Crown className="h-4 w-4 text-amber-400" />
                  <span className="font-semibold text-amber-300 text-sm">{t('حدود المؤسسة')}</span>
                  <span className="text-[11px] text-amber-200/70">({t('المالك يستطيع إضافة ضمن هذه الحدود')})</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('عدد المشاريع المسموح')}</Label>
                    <Input
                      type="number"
                      min="1"
                      value={newTenantForm.max_projects}
                      onChange={(e) => setNewTenantForm({...newTenantForm, max_projects: parseInt(e.target.value) || 1})}
                      className="bg-[#1A284E]/50 border-[#2A3A66]"
                      data-testid="new-tenant-max-projects"
                    />
                    <p className="text-[10px] text-gray-400">{t('كم مطعم/صالون/عيادة... يستطيع إنشاءه')}</p>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('فروع لكل مشروع')}</Label>
                    <Input
                      type="number"
                      min="1"
                      value={newTenantForm.max_branches_per_project}
                      onChange={(e) => setNewTenantForm({...newTenantForm, max_branches_per_project: parseInt(e.target.value) || 1})}
                      className="bg-[#1A284E]/50 border-[#2A3A66]"
                      data-testid="new-tenant-max-branches-per-project"
                    />
                    <p className="text-[10px] text-gray-400">{t('كم فرع لكل مشروع')}</p>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('مستخدمين لكل فرع')}</Label>
                    <Input
                      type="number"
                      min="1"
                      value={newTenantForm.max_users_per_branch}
                      onChange={(e) => setNewTenantForm({...newTenantForm, max_users_per_branch: parseInt(e.target.value) || 5})}
                      className="bg-[#1A284E]/50 border-[#2A3A66]"
                      data-testid="new-tenant-max-users-per-branch"
                    />
                    <p className="text-[10px] text-gray-400">{t('كاشير + مدير + موظفين')}</p>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('مديرين لكل مشروع')}</Label>
                    <Input
                      type="number"
                      min="1"
                      value={newTenantForm.max_admins_per_project}
                      onChange={(e) => setNewTenantForm({...newTenantForm, max_admins_per_project: parseInt(e.target.value) || 1})}
                      className="bg-[#1A284E]/50 border-[#2A3A66]"
                      data-testid="new-tenant-max-admins-per-project"
                    />
                    <p className="text-[10px] text-gray-400">{t('كم مدير إدارة لكل مشروع')}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('الحد الأقصى للفروع')}</Label>
                <Input
                  type="number"
                  min="1"
                  value={newTenantForm.max_branches}
                  onChange={(e) => setNewTenantForm({...newTenantForm, max_branches: parseInt(e.target.value) || 1})}
                  className="bg-[#1A284E]/50 border-[#2A3A66]"
                />
              </div>
              <div className="space-y-2">
                <Label>{t('الحد الأقصى للمستخدمين')}</Label>
                <Input
                  type="number"
                  min="1"
                  value={newTenantForm.max_users}
                  onChange={(e) => setNewTenantForm({...newTenantForm, max_users: parseInt(e.target.value) || 5})}
                  className="bg-[#1A284E]/50 border-[#2A3A66]"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewTenant(false)} className="border-[#2A3A66]">
              {t('إلغاء')}
            </Button>
            <Button onClick={createTenant} className="bg-amber-600 hover:bg-amber-700">
              <Plus className="h-4 w-4 ml-2" />
              {t('إنشاء العميل')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ⭐ أكتوبر 2026: Dialog تحويل مستوى الحساب (تجريبي/عميل فعال/مؤسسة) */}
      <Dialog open={showChangeTier} onOpenChange={setShowChangeTier}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-400" />
              {t('تحويل مستوى الحساب')} — {selectedTenant?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-3 gap-3">
              <Button
                type="button"
                variant="outline"
                className={`h-24 flex flex-col items-center justify-center gap-1 ${
                  tierForm.account_tier === 'trial'
                    ? 'bg-yellow-600 hover:bg-yellow-700 border-yellow-500 text-white'
                    : 'border-[#2A3A66] hover:bg-[#1A284E]'
                }`}
                onClick={() => setTierForm({...tierForm, account_tier: 'trial'})}
                data-testid="tier-change-trial"
              >
                <Play className="h-5 w-5" />
                <span className="text-sm font-semibold">{t('تجريبي')}</span>
                <span className="text-[10px] opacity-80">{t('بدون قيود')}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                className={`h-24 flex flex-col items-center justify-center gap-1 ${
                  tierForm.account_tier === 'customer'
                    ? 'bg-green-600 hover:bg-green-700 border-green-500 text-white'
                    : 'border-[#2A3A66] hover:bg-[#1A284E]'
                }`}
                onClick={() => setTierForm({...tierForm, account_tier: 'customer'})}
                data-testid="tier-change-customer"
              >
                <Building2 className="h-5 w-5" />
                <span className="text-sm font-semibold">{t('عميل فعال')}</span>
                <span className="text-[10px] opacity-80">{t('مشروع واحد')}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                className={`h-24 flex flex-col items-center justify-center gap-1 ${
                  tierForm.account_tier === 'enterprise'
                    ? 'bg-amber-600 hover:bg-amber-700 border-amber-500 text-white'
                    : 'border-[#2A3A66] hover:bg-[#1A284E]'
                }`}
                onClick={() => setTierForm({...tierForm, account_tier: 'enterprise'})}
                data-testid="tier-change-enterprise"
              >
                <Crown className="h-5 w-5" />
                <span className="text-sm font-semibold">{t('مؤسسة')}</span>
                <span className="text-[10px] opacity-80">{t('صلاحيات موسعة')}</span>
              </Button>
            </div>

            {/* حدود المؤسسة — تظهر فقط عند اختيار "مؤسسة" */}
            {tierForm.account_tier === 'enterprise' && (
              <div className="space-y-3 p-4 border border-amber-500/40 rounded-lg bg-amber-500/5">
                <div className="flex items-center gap-2 pb-1 border-b border-amber-500/30">
                  <Crown className="h-4 w-4 text-amber-400" />
                  <span className="font-semibold text-amber-300 text-sm">{t('حدود المؤسسة')}</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('عدد المشاريع المسموح')}</Label>
                    <Input
                      type="number" min="1"
                      value={tierForm.max_projects}
                      onChange={(e) => setTierForm({...tierForm, max_projects: parseInt(e.target.value) || 1})}
                      className="bg-[#1A284E]/50 border-[#2A3A66]"
                      data-testid="tier-max-projects"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('فروع لكل مشروع')}</Label>
                    <Input
                      type="number" min="1"
                      value={tierForm.max_branches_per_project}
                      onChange={(e) => setTierForm({...tierForm, max_branches_per_project: parseInt(e.target.value) || 1})}
                      className="bg-[#1A284E]/50 border-[#2A3A66]"
                      data-testid="tier-max-branches"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('مستخدمين لكل فرع')}</Label>
                    <Input
                      type="number" min="1"
                      value={tierForm.max_users_per_branch}
                      onChange={(e) => setTierForm({...tierForm, max_users_per_branch: parseInt(e.target.value) || 5})}
                      className="bg-[#1A284E]/50 border-[#2A3A66]"
                      data-testid="tier-max-users"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('مديرين لكل مشروع')}</Label>
                    <Input
                      type="number" min="1"
                      value={tierForm.max_admins_per_project}
                      onChange={(e) => setTierForm({...tierForm, max_admins_per_project: parseInt(e.target.value) || 1})}
                      className="bg-[#1A284E]/50 border-[#2A3A66]"
                      data-testid="tier-max-admins"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowChangeTier(false)} className="border-[#2A3A66]">
              {t('إلغاء')}
            </Button>
            <Button
              onClick={async () => {
                if (!selectedTenant) return;
                setTierSaving(true);
                const payload = { account_tier: tierForm.account_tier };
                if (tierForm.account_tier === 'enterprise') {
                  Object.assign(payload, {
                    max_projects: tierForm.max_projects,
                    max_branches_per_project: tierForm.max_branches_per_project,
                    max_users_per_branch: tierForm.max_users_per_branch,
                    max_admins_per_project: tierForm.max_admins_per_project,
                  });
                }
                // 🔑 إرسال super_admin token صراحةً
                const _tok = localStorage.getItem('super_admin_token') || localStorage.getItem('token');
                // ⚠️ Feb 2026: اعزل فشل API عن أي خطأ محلي في post-save (مثل fetchData)
                //    قبل: ReferenceError على fetchTenants() كان يُلتقط هنا ويظهر "فشل التحويل" وهمياً.
                let _saved = false;
                try {
                  const res = await axios.put(
                    `${API}/super-admin/tenants/${selectedTenant.id}`,
                    payload,
                    { headers: { Authorization: `Bearer ${_tok}` } }
                  );
                  _saved = res && res.status >= 200 && res.status < 300;
                } catch (e) {
                  console.error('tier update failed:', e?.response?.status, e?.response?.data);
                  toast.error(e.response?.data?.detail || t('فشل التحويل'));
                  setTierSaving(false);
                  return;
                }
                if (_saved) {
                  toast.success(t('تم تحويل مستوى الحساب بنجاح'));
                  setShowChangeTier(false);
                  // post-save refresh — أي خطأ هنا لا يؤثر على رسالة النجاح
                  try { await fetchData(); } catch (_e) { console.warn('post-save refresh failed:', _e); }
                }
                setTierSaving(false);
              }}
              disabled={tierSaving}
              className="bg-amber-600 hover:bg-amber-700"
              data-testid="tier-change-save"
            >
              {tierSaving ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <Crown className="h-4 w-4 ml-2" />}
              {t('حفظ التحويل')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: تأكيد الحذف */}
      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white">
          <DialogHeader>
            <DialogTitle className="text-xl text-red-400">{t('تأكيد الحذف النهائي')}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-gray-300">
              {t('هل أنت متأكد من حذف العميل')} <span className="font-bold text-white">{selectedTenant?.name}</span>؟
            </p>
            <p className="text-red-400 text-sm mt-2">
              {t('هذا الإجراء نهائي ولا يمكن التراجع عنه. سيتم حذف جميع بيانات العميل.')}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteConfirm(false)} className="border-[#2A3A66]">
              {t('إلغاء')}
            </Button>
            <Button onClick={deleteTenant} className="bg-red-600 hover:bg-red-700">
              <Trash2 className="h-4 w-4 ml-2" />
              {t('حذف نهائي')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: إعادة تعيين كلمة المرور */}
      <Dialog open={showResetPassword} onOpenChange={setShowResetPassword}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white">
          <DialogHeader>
            <DialogTitle className="text-xl">{t('إعادة تعيين كلمة المرور')}</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <p className="text-gray-300">
              {t('إعادة تعيين كلمة المرور للعميل')}: <span className="font-bold text-white">{selectedTenant?.owner_email}</span>
            </p>
            <div className="space-y-2">
              <Label>{t('كلمة المرور الجديدة')}</Label>
              <Input
                type="password"
                placeholder={t('أدخل كلمة المرور الجديدة')}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="bg-[#1A284E]/50 border-[#2A3A66]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowResetPassword(false)} className="border-[#2A3A66]">
              {t('إلغاء')}
            </Button>
            <Button onClick={resetPassword} className="bg-yellow-600 hover:bg-yellow-700">
              <Key className="h-4 w-4 ml-2" />
              {t('تغيير كلمة المرور')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: تعديل العميل */}
      <Dialog open={showEditTenant} onOpenChange={setShowEditTenant}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl">{t('تعديل بيانات العميل')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('اسم المطعم')}</Label>
                <Input
                  value={editTenantForm.name}
                  onChange={(e) => setEditTenantForm({...editTenantForm, name: e.target.value})}
                  className="bg-[#1A284E]/50 border-[#2A3A66]"
                />
              </div>
              <div className="space-y-2">
                <Label>{t('نوع الاشتراك')}</Label>
                <Select 
                  value={editTenantForm.subscription_type} 
                  onValueChange={(v) => setEditTenantForm({...editTenantForm, subscription_type: v})}
                >
                  <SelectTrigger className="bg-[#1A284E]/50 border-[#2A3A66]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="demo">{t('تجريبي')}</SelectItem>
                    <SelectItem value="trial">{t('فترة تجريبية')}</SelectItem>
                    <SelectItem value="bronze">🥉 {t('برونزية')}</SelectItem>
                    <SelectItem value="silver">🥈 {t('فضية')}</SelectItem>
                    <SelectItem value="gold">🥇 {t('ذهبية')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('اسم المالك')}</Label>
                <Input
                  value={editTenantForm.owner_name}
                  onChange={(e) => setEditTenantForm({...editTenantForm, owner_name: e.target.value})}
                  className="bg-[#1A284E]/50 border-[#2A3A66]"
                />
              </div>
              <div className="space-y-2">
                <Label>{t('البريد الإلكتروني')}</Label>
                <Input
                  value={editTenantForm.owner_email}
                  onChange={(e) => setEditTenantForm({...editTenantForm, owner_email: e.target.value})}
                  className="bg-[#1A284E]/50 border-[#2A3A66]"
                  dir="ltr"
                />
              </div>
            </div>
            {/* 🔑 حقل كلمة مرور المالك — تُحفَظ في vault + hash عند الحفظ */}
            <div className="grid grid-cols-1 gap-4 mt-2">
              <div className="space-y-2 p-3 bg-emerald-600/10 border border-emerald-500/30 rounded-lg">
                <Label className="text-emerald-300 font-semibold">
                  🔑 {t('كلمة مرور المالك (اختياري — اتركها فارغة للإبقاء على الحالية)')}
                </Label>
                <Input
                  type="text"
                  placeholder={t('اكتب كلمة المرور الجديدة إن أردت تغييرها')}
                  value={editTenantForm.owner_password || ''}
                  onChange={(e) => setEditTenantForm({...editTenantForm, owner_password: e.target.value})}
                  className="bg-[#1A284E]/50 border-emerald-500/40 text-white font-mono"
                  dir="ltr"
                  data-testid="edit-tenant-owner-password"
                />
                <p className="text-xs text-emerald-200/70">
                  {t('عند الحفظ: تُحدَّث كلمة الدخول للمالك + تُحفَظ في الخزنة لإرسالها عبر زر الترحيب')}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('رقم الهاتف')}</Label>
                <PhoneCountryInput
                  value={editTenantForm.owner_phone}
                  onChange={(val) => setEditTenantForm({...editTenantForm, owner_phone: val})}
                  testId="edit-tenant-phone"
                />
              </div>
              <div className="space-y-2">
                <Label>{t('الحد الأقصى للفروع')}</Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 border-[#2A3A66] hover:bg-red-500/20"
                    onClick={() => setEditTenantForm({...editTenantForm, max_branches: Math.max(1, (editTenantForm.max_branches || 1) - 1)})}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <Input
                    type="number"
                    value={editTenantForm.max_branches}
                    onChange={(e) => setEditTenantForm({...editTenantForm, max_branches: parseInt(e.target.value) || 1})}
                    className="bg-[#1A284E]/50 border-[#2A3A66] text-center"
                    min="1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 border-[#2A3A66] hover:bg-green-500/20"
                    onClick={() => setEditTenantForm({...editTenantForm, max_branches: (editTenantForm.max_branches || 1) + 1})}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t('الحد الأقصى للمستخدمين')}</Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 border-[#2A3A66] hover:bg-red-500/20"
                    onClick={() => setEditTenantForm({...editTenantForm, max_users: Math.max(1, (editTenantForm.max_users || 5) - 1)})}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <Input
                    type="number"
                    value={editTenantForm.max_users}
                    onChange={(e) => setEditTenantForm({...editTenantForm, max_users: parseInt(e.target.value) || 1})}
                    className="bg-[#1A284E]/50 border-[#2A3A66] text-center"
                    min="1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 border-[#2A3A66] hover:bg-green-500/20"
                    onClick={() => setEditTenantForm({...editTenantForm, max_users: (editTenantForm.max_users || 5) + 1})}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* قسم إدارة الاشتراك والتجديد */}
            <div className="border-t border-[#2A3A66] pt-4 mt-4">
              <h3 className="text-sm font-bold text-yellow-400 mb-3 flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                {t('إدارة الاشتراك')}
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t('تاريخ انتهاء الاشتراك')}</Label>
                  <Input
                    type="date"
                    value={editTenantForm.subscription_end}
                    onChange={(e) => setEditTenantForm({...editTenantForm, subscription_end: e.target.value})}
                    className="bg-[#1A284E]/50 border-[#2A3A66]"
                  />
                  {editTenantForm.subscription_end && (
                    <p className="text-xs text-gray-400">
                      {new Date(editTenantForm.subscription_end) < new Date() 
                        ? <span className="text-red-400">{t('منتهي')}</span>
                        : <span className="text-green-400">{t('نشط')}</span>
                      }
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>{t('تمديد المدة (أشهر)')}</Label>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 border-[#2A3A66] hover:bg-red-500/20"
                      onClick={() => setEditTenantForm({...editTenantForm, extend_months: Math.max(0, (editTenantForm.extend_months || 0) - 1)})}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <Input
                      type="number"
                      value={editTenantForm.extend_months}
                      onChange={(e) => setEditTenantForm({...editTenantForm, extend_months: parseInt(e.target.value) || 0})}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-center"
                      min="0"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 border-[#2A3A66] hover:bg-green-500/20"
                      onClick={() => setEditTenantForm({...editTenantForm, extend_months: (editTenantForm.extend_months || 0) + 1})}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  {editTenantForm.extend_months > 0 && (
                    <p className="text-xs text-green-400">
                      {t('سيتم إضافة')} {editTenantForm.extend_months} {t('شهر للاشتراك')}
                    </p>
                  )}
                </div>
              </div>
              {/* أزرار سريعة للتجديد */}
              <div className="flex gap-2 mt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="border-[#2A3A66] hover:bg-blue-500/20"
                  onClick={() => setEditTenantForm({...editTenantForm, extend_months: 1})}
                >
                  +1 {t('شهر')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="border-[#2A3A66] hover:bg-blue-500/20"
                  onClick={() => setEditTenantForm({...editTenantForm, extend_months: 3})}
                >
                  +3 {t('أشهر')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="border-[#2A3A66] hover:bg-blue-500/20"
                  onClick={() => setEditTenantForm({...editTenantForm, extend_months: 6})}
                >
                  +6 {t('أشهر')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="border-[#2A3A66] hover:bg-green-500/20"
                  onClick={() => setEditTenantForm({...editTenantForm, extend_months: 12})}
                >
                  +1 {t('سنة')}
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditTenant(false)} className="border-[#2A3A66]">
              {t('إلغاء')}
            </Button>
            <Button onClick={updateTenant} className="bg-blue-600 hover:bg-blue-700">
              <Check className="h-4 w-4 ml-2" />
              {t('حفظ التعديلات')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: العرض المباشر */}
      <Dialog open={showLiveView} onOpenChange={setShowLiveView}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white max-w-4xl">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-2">
              <Activity className="h-5 w-5 text-green-400" />
              {t('العرض المباشر')} - {selectedTenant?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="grid grid-cols-4 gap-4">
              <Card className="bg-[#1A284E]/50 border-[#2A3A66]">
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-green-400">{liveStats?.orders_today || 0}</p>
                  <p className="text-sm text-gray-400">{t('طلبات اليوم')}</p>
                </CardContent>
              </Card>
              <Card className="bg-[#1A284E]/50 border-[#2A3A66]">
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-blue-400">{liveStats?.sales_today?.toFixed(2) || '0.00'}</p>
                  <p className="text-sm text-gray-400">{t('مبيعات اليوم')}</p>
                </CardContent>
              </Card>
              <Card className="bg-[#1A284E]/50 border-[#2A3A66]">
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-yellow-400">{liveStats?.active_orders || 0}</p>
                  <p className="text-sm text-gray-400">{t('طلبات نشطة')}</p>
                </CardContent>
              </Card>
              <Card className="bg-[#1A284E]/50 border-[#2A3A66]">
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-amber-400">{liveStats?.users_count || 0}</p>
                  <p className="text-sm text-gray-400">{t('المستخدمين')}</p>
                </CardContent>
              </Card>
            </div>
            <div className="text-center text-gray-400 text-sm">
              <RefreshCw className="inline h-4 w-4 ml-1 animate-spin" />
              {t('يتم التحديث تلقائياً كل 30 ثانية')}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowLiveView(false)} className="border-[#2A3A66]">
              {t('إغلاق')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: إدارة الميزات والصلاحيات */}
      <Dialog open={showFeaturesModal} onOpenChange={setShowFeaturesModal}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white max-w-4xl max-h-[85vh] overflow-hidden">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle className="text-xl flex items-center gap-2">
                <Settings className="h-5 w-5 text-amber-400" />
                {t('صلاحيات الميزات')} - {selectedTenant?.name}
              </DialogTitle>
              <div className="flex items-center gap-2">
                <Button 
                  size="sm" 
                  className="bg-green-600 hover:bg-green-700 gap-1"
                  onClick={() => {
                    const allEnabled = {};
                    Object.keys(tenantFeatures).forEach(key => allEnabled[key] = true);
                    setTenantFeatures(allEnabled);
                  }}
                >
                  <Check className="h-4 w-4" />
                  {t('تفعيل الكل')}
                </Button>
                <Button 
                  size="sm" 
                  variant="destructive"
                  className="gap-1"
                  onClick={() => {
                    const allDisabled = {};
                    Object.keys(tenantFeatures).forEach(key => allDisabled[key] = false);
                    setTenantFeatures(allDisabled);
                  }}
                >
                  <X className="h-4 w-4" />
                  {t('تعطيل الكل')}
                </Button>
              </div>
            </div>
            <DialogDescription className="sr-only">
              {t('إدارة صلاحيات الميزات المتاحة لهذا العميل')}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-6 overflow-y-auto max-h-[60vh] pr-2">
            {featuresLoading ? (
              <div className="text-center py-8">
                <RefreshCw className="h-8 w-8 animate-spin mx-auto text-gray-400" />
              </div>
            ) : (
              <>
                {/* الميزات الأساسية - جميع أيقونات الإجراءات السريعة */}
                <div className="space-y-3">
                  <h3 className="font-bold text-green-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                    <Layers className="h-4 w-4" />
                    {t('الميزات الأساسية')}
                  </h3>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { key: 'showPOS', label: t('نقطة البيع'), icon: Monitor },
                      { key: 'showTables', label: t('الطاولات'), icon: LayoutGrid },
                      { key: 'showOrders', label: t('الطلبات'), icon: FileText },
                      { key: 'showKitchen', label: t('شاشة المطبخ'), icon: ChefHat },
                      { key: 'showReports', label: t('التقارير'), icon: BarChart3 },
                      { key: 'showRatings', label: t('التقييمات'), icon: Star },
                      { key: 'showDelivery', label: t('التوصيل'), icon: Truck },
                      { key: 'showInventoryReports', label: t('تقارير المخزون'), icon: Package },
                      { key: 'showBranchOrders', label: t('طلبات الفروع'), icon: GitBranch },
                      { key: 'showWarehouse', label: t('المخزن والتصنيع'), icon: Boxes },
                      { key: 'showPurchasing', label: t('المشتريات'), icon: ShoppingCart },
                      { key: 'showExpenses', label: t('المصاريف'), icon: Receipt },
                      { key: 'showOwnerWallet', label: t('خزينة المالك'), icon: Wallet },
                      { key: 'showCoupons', label: t('الكوبونات'), icon: Tag },
                      { key: 'showLoyalty', label: t('برنامج الولاء'), icon: Gift },
                      { key: 'showCallCenter', label: t('لوحة كول سنتر'), icon: Headphones },
                      { key: 'showCallLogs', label: t('سجل المكالمات'), icon: Phone },
                      { key: 'showHR', label: t('الموارد البشرية'), icon: Users },
                      { key: 'showReservations', label: t('الحجوزات'), icon: CalendarDays },
                      { key: 'showSettings', label: t('الإعدادات'), icon: Settings },
                      { key: 'showExternalBranches', label: t('الفروع الخارجية'), icon: Building2 },
                      { key: 'showCaptainsManagement', label: t('إدارة الطلبات والكابتن'), icon: Users },
                      { key: 'showExternalPurchasesReport', label: t('تقرير المشتريات الخارجية'), icon: ShoppingCart },
                      { key: 'showPriceIncreaseReport', label: t('تقرير زيادة الأسعار'), icon: TrendingUp },
                    ].map(item => (
                      <label key={item.key} className="flex items-center justify-between p-2 bg-[#1A284E]/30 rounded-lg hover:bg-[#1A284E]/50 cursor-pointer">
                        <div className="flex items-center gap-2">
                          <item.icon className="h-4 w-4 text-gray-400" />
                          <span className="text-xs">{item.label}</span>
                        </div>
                        <Switch
                          checked={tenantFeatures[item.key] || false}
                          onCheckedChange={(checked) => setTenantFeatures({...tenantFeatures, [item.key]: checked})}
                        />
                      </label>
                    ))}
                  </div>
                </div>

                {/* ميزات الإعدادات - جميع تبويبات الإعدادات */}
                <div className="space-y-3">
                  <h3 className="font-bold text-yellow-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                    <Settings className="h-4 w-4" />
                    {t('ميزات الإعدادات')}
                  </h3>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { key: 'settingsAppearance', label: t('المظهر'), icon: Palette },
                      { key: 'settingsRestaurant', label: t('المطعم'), icon: Store },
                      { key: 'settingsUsers', label: t('المستخدمين'), icon: User },
                      { key: 'settingsCustomers', label: t('العملاء'), icon: Users },
                      { key: 'settingsBranches', label: t('الفروع'), icon: Building2 },
                      { key: 'settingsCategories', label: t('الفئات'), icon: FolderTree },
                      { key: 'settingsProducts', label: t('المنتجات'), icon: Package },
                      { key: 'settingsPrinters', label: t('الطابعات'), icon: Printer },
                      { key: 'settingsDeliveryCompanies', label: t('شركات التوصيل'), icon: Truck },
                      { key: 'settingsCallCenter', label: t('كول سنتر'), icon: Headphones },
                      { key: 'settingsNotifications', label: t('الإشعارات'), icon: Bell },
                      { key: 'settingsInvoice', label: t('إعدادات القائمة'), icon: Receipt },
                      { key: 'settingsSystem', label: t('إعدادات النظام'), icon: Cog },
                      { key: 'settingsInventory', label: t('إعدادات المخزون'), icon: Boxes },
                      { key: 'settingsPayment', label: t('الدفع الإلكتروني'), icon: CreditCard },
                    ].map(item => (
                      <label key={item.key} className="flex items-center justify-between p-2 bg-[#1A284E]/30 rounded-lg hover:bg-[#1A284E]/50 cursor-pointer">
                        <div className="flex items-center gap-2">
                          <item.icon className="h-4 w-4 text-gray-400" />
                          <span className="text-xs">{item.label}</span>
                        </div>
                        <Switch
                          checked={tenantFeatures[item.key] || false}
                          onCheckedChange={(checked) => setTenantFeatures({...tenantFeatures, [item.key]: checked})}
                        />
                      </label>
                    ))}
                  </div>
                </div>

                {/* ميزات التقارير */}
                <div className="space-y-3">
                  <h3 className="font-bold text-amber-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                    <BarChart3 className="h-4 w-4" />
                    {t('ميزات التقارير')}
                  </h3>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { key: 'showSmartReports', label: t('التقارير الذكية'), icon: BrainCircuit },
                      { key: 'showComprehensiveReport', label: t('التقرير الشامل'), icon: FileText },
                { key: 'showBreakEvenReport', label: t('تقرير تحليل الربح الصافي والتكاليف'), icon: TrendingUp },
                    ].map(item => (
                      <label key={item.key} className="flex items-center justify-between p-3 bg-[#1A284E]/30 rounded-lg hover:bg-[#1A284E]/50 cursor-pointer">
                        <div className="flex items-center gap-2">
                          <item.icon className="h-5 w-5 text-gray-400" />
                          <span className="text-sm">{item.label}</span>
                        </div>
                        <Switch
                          checked={tenantFeatures[item.key] || false}
                          onCheckedChange={(checked) => setTenantFeatures({...tenantFeatures, [item.key]: checked})}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowFeaturesModal(false)} className="border-[#2A3A66]">
              {t('إلغاء')}
            </Button>
            <Button onClick={saveTenantFeatures} className="bg-amber-600 hover:bg-amber-700">
              <Check className="h-4 w-4 ml-2" />
              {t('حفظ الميزات')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: تأكيد تصفير المبيعات */}
      <Dialog open={showResetSalesConfirm} onOpenChange={setShowResetSalesConfirm}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white">
          <DialogHeader>
            <DialogTitle className="text-xl text-orange-400">{t('تأكيد تصفير المبيعات')}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-gray-300">
              {t('هل أنت متأكد من تصفير مبيعات')} <span className="font-bold text-white">{selectedTenant?.name}</span>؟
            </p>
            <p className="text-orange-400 text-sm mt-2">
              {t('سيتم حذف جميع الطلبات والمبيعات. هذا الإجراء لا يمكن التراجع عنه.')}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowResetSalesConfirm(false)} className="border-[#2A3A66]">
              {t('إلغاء')}
            </Button>
            <Button onClick={resetTenantSales} className="bg-orange-600 hover:bg-orange-700">
              <RotateCcw className="h-4 w-4 ml-2" />
              {t('تصفير المبيعات')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: تصفير فرع محدد */}
      <Dialog open={showResetBranchDialog} onOpenChange={(open) => { setShowResetBranchDialog(open); if (!open) { setConfirmBranchReset(null); setTenantBranches([]); }}}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white max-w-lg" data-testid="reset-branch-dialog">
          <DialogHeader>
            <DialogTitle className="text-xl text-pink-400 flex items-center gap-2">
              <Store className="h-5 w-5" />
              {t('تصفير فرع محدد')}
            </DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <p className="text-gray-300 mb-3 text-sm">
              {t('العميل')}: <span className="font-bold text-white">{selectedTenant?.name}</span>
            </p>
            <p className="text-pink-300 text-xs mb-3">
              {t('سيُحذف من هذا الفرع فقط: كل الطلبات (نقد/بطاقة/آجل/توصيل/شركات) + الإلغاءات + المرتجعات + الورديات + إغلاقات الصندوق (قديمة وجديدة) + المصاريف + سجلات الصندوق + حركات المخزون + الحجوزات + المراجعات + الكوبونات المُستخدمة + سجل التدقيق + المكالمات. كما يُحذف مخزون الفرع (المنتجات والمواد) نهائياً ليعود الفرع جديداً بلا مواد ولا مبيعات ويبدأ بجرد صحيح من الصفر.')}
            </p>
            <p className="text-emerald-300 text-xs mb-4">
              {t('لن يُحذف: المنتجات، الفئات، الموظفون، الطابعات، إعدادات الفرع، الموردون، الرواتب، السلف، الحضور.')}
            </p>
            
            {tenantBranches.length === 0 ? (
              <div className="text-center text-gray-400 py-6">{t('لا توجد فروع لهذا العميل')}</div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {tenantBranches.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between p-3 bg-[#070E22] rounded-lg border border-[#2A3A66]"
                    data-testid={`branch-row-${b.id}`}
                  >
                    <div>
                      <div className="font-bold text-white">{b.name}</div>
                      {b.address && <div className="text-xs text-gray-400 mt-1">{b.address}</div>}
                    </div>
                    {confirmBranchReset?.branchId === b.id ? (
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setConfirmBranchReset(null)}
                          className="border-[#2A3A66] text-xs h-8"
                          data-testid={`cancel-reset-${b.id}`}
                        >
                          {t('إلغاء')}
                        </Button>
                        <Button
                          size="sm"
                          onClick={async () => {
                            await resetBranchSales(selectedTenant.id, b.id, b.name);
                            setConfirmBranchReset(null);
                          }}
                          className="bg-red-600 hover:bg-red-700 text-xs h-8"
                          data-testid={`confirm-reset-${b.id}`}
                        >
                          <RotateCcw className="h-3 w-3 ml-1" />
                          {t('تأكيد التصفير')}
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => setConfirmBranchReset({ branchId: b.id, name: b.name })}
                        className="bg-pink-600 hover:bg-pink-700 text-xs h-8"
                        data-testid={`reset-branch-btn-${b.id}`}
                      >
                        <RotateCcw className="h-3 w-3 ml-1" />
                        {t('تصفير الفرع')}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowResetBranchDialog(false)} className="border-[#2A3A66]">
              {t('إغلاق')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      {/* Modal: تأكيد تصفير المخزون */}
      <Dialog open={showResetInventoryConfirm} onOpenChange={setShowResetInventoryConfirm}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white">
          <DialogHeader>
            <DialogTitle className="text-xl text-amber-400">{t('تأكيد تصفير المخزون')}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-gray-300">
              {t('هل أنت متأكد من تصفير مخزون')} <span className="font-bold text-white">{selectedTenant?.name}</span>؟
            </p>
            <p className="text-amber-400 text-sm mt-2">
              {t('سيتم حذف جميع بيانات المخزون والمشتريات. هذا الإجراء لا يمكن التراجع عنه.')}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowResetInventoryConfirm(false)} className="border-[#2A3A66]">
              {t('إلغاء')}
            </Button>
            <Button onClick={resetTenantInventory} className="bg-amber-600 hover:bg-amber-700">
              <Package className="h-4 w-4 ml-2" />
              {t('تصفير المخزون')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: تأكيد تصفير الموارد البشرية */}
      <Dialog open={showResetHRConfirm} onOpenChange={setShowResetHRConfirm}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white">
          <DialogHeader>
            <DialogTitle className="text-xl text-teal-400">{t('تأكيد تصفير الموارد البشرية')}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-gray-300">
              {t('هل أنت متأكد من تصفير الموارد البشرية لـ')} <span className="font-bold text-white">{selectedTenant?.name}</span>؟
            </p>
            <p className="text-teal-400 text-sm mt-2">
              {t('سيتم حذف: الموظفين، الخصومات، المكافآت، السلف، الحضور، كشوف الرواتب، أجهزة البصمة. هذا الإجراء لا يمكن التراجع عنه.')}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowResetHRConfirm(false)} className="border-[#2A3A66]">
              {t('إلغاء')}
            </Button>
            <Button onClick={resetTenantHR} className="bg-teal-600 hover:bg-teal-700" data-testid="confirm-reset-hr-btn">
              <Users className="h-4 w-4 ml-2" />
              {t('تصفير الموارد البشرية')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: تفاصيل العميل */}
      <Dialog open={showTenantDetails} onOpenChange={setShowTenantDetails}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-2">
              <Building2 className="h-5 w-5 text-amber-400" />
              {t('تفاصيل العميل')} - {selectedTenant?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-6">
            {tenantDetails ? (
              <>
                {/* معلومات أساسية */}
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h3 className="font-bold text-green-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                      <Building2 className="h-4 w-4" />
                      {t('معلومات المطعم')}
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center p-2 bg-[#1A284E]/30 rounded">
                        <span className="text-gray-400">{t('اسم المطعم')}</span>
                        <span className="font-medium">{tenantDetails.tenant?.name || selectedTenant?.name || '-'}</span>
                      </div>
                      <div className="flex justify-between items-center p-2 bg-[#1A284E]/30 rounded">
                        <span className="text-gray-400">{t('المعرف (Slug)')}</span>
                        <span className="font-medium text-blue-400" dir="ltr">/{tenantDetails.tenant?.slug || selectedTenant?.slug || '-'}</span>
                      </div>
                      <div className="flex justify-between items-center p-2 bg-[#1A284E]/30 rounded">
                        <span className="text-gray-400">{t('نوع الاشتراك')}</span>
                        <Badge className={
                          (tenantDetails.tenant?.subscription_type || selectedTenant?.subscription_type) === 'gold' ? 'bg-yellow-500/20 text-yellow-400' :
                          (tenantDetails.tenant?.subscription_type || selectedTenant?.subscription_type) === 'silver' ? 'bg-gray-400/20 text-gray-300' :
                          (tenantDetails.tenant?.subscription_type || selectedTenant?.subscription_type) === 'bronze' ? 'bg-amber-600/20 text-amber-400' :
                          'bg-blue-500/20 text-blue-400'
                        }>
                          {(tenantDetails.tenant?.subscription_type || selectedTenant?.subscription_type) === 'gold' ? '🥇 ' + t('ذهبية') : 
                           (tenantDetails.tenant?.subscription_type || selectedTenant?.subscription_type) === 'silver' ? '🥈 ' + t('فضية') : 
                           (tenantDetails.tenant?.subscription_type || selectedTenant?.subscription_type) === 'bronze' ? '🥉 ' + t('برونزية') : 
                           (tenantDetails.tenant?.subscription_type || selectedTenant?.subscription_type) === 'demo' ? t('تجريبي') : t('فترة تجريبية')}
                        </Badge>
                      </div>
                      <div className="flex justify-between items-center p-2 bg-[#1A284E]/30 rounded">
                        <span className="text-gray-400">{t('الحالة')}</span>
                        <Badge className={(tenantDetails.tenant?.is_active !== false && selectedTenant?.is_active !== false) ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}>
                          {(tenantDetails.tenant?.is_active !== false && selectedTenant?.is_active !== false) ? t('نشط') : t('معطل')}
                        </Badge>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <h3 className="font-bold text-blue-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                      <User className="h-4 w-4" />
                      {t('معلومات المالك')}
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center p-2 bg-[#1A284E]/30 rounded">
                        <span className="text-gray-400">{t('اسم المالك')}</span>
                        <span className="font-medium">{tenantDetails.tenant?.owner_name || selectedTenant?.owner_name || '-'}</span>
                      </div>
                      <div className="flex justify-between items-center p-2 bg-[#1A284E]/30 rounded">
                        <span className="text-gray-400">{t('البريد الإلكتروني')}</span>
                        <span className="font-medium text-blue-400" dir="ltr">{tenantDetails.tenant?.owner_email || selectedTenant?.owner_email || '-'}</span>
                      </div>
                      <div className="flex justify-between items-center p-2 bg-[#1A284E]/30 rounded">
                        <span className="text-gray-400">{t('رقم الهاتف')}</span>
                        <span className="font-medium" dir="ltr">{tenantDetails.tenant?.owner_phone || selectedTenant?.owner_phone || '-'}</span>
                      </div>
                      <div className="flex justify-between items-center p-2 bg-[#1A284E]/30 rounded">
                        <span className="text-gray-400">{t('تاريخ الإنشاء')}</span>
                        <span className="font-medium">
                          {(tenantDetails.tenant?.created_at || selectedTenant?.created_at) 
                            ? new Date(tenantDetails.tenant?.created_at || selectedTenant?.created_at).toLocaleDateString('en-US') 
                            : '-'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* إحصائيات وحدود */}
                <div className="space-y-4">
                  <h3 className="font-bold text-yellow-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                    <BarChart3 className="h-4 w-4" />
                    {t('الحدود والإحصائيات')}
                  </h3>
                  <div className="grid grid-cols-4 gap-4">
                    <div className="text-center p-4 bg-[#1A284E]/30 rounded-lg">
                      <p className="text-2xl font-bold text-blue-400">{tenantDetails.stats?.branches_count || tenantDetails.branches?.length || 0}</p>
                      <p className="text-sm text-gray-400">{t('الفروع')}</p>
                      <p className="text-xs text-gray-500 mt-1">{t('الحد')}: {tenantDetails.tenant?.max_branches || selectedTenant?.max_branches || '-'}</p>
                    </div>
                    <div className="text-center p-4 bg-[#1A284E]/30 rounded-lg">
                      <p className="text-2xl font-bold text-green-400">{tenantDetails.stats?.users_count || tenantDetails.users?.length || 0}</p>
                      <p className="text-sm text-gray-400">{t('المستخدمين')}</p>
                      <p className="text-xs text-gray-500 mt-1">{t('الحد')}: {tenantDetails.tenant?.max_users || selectedTenant?.max_users || '-'}</p>
                    </div>
                    <div className="text-center p-4 bg-[#1A284E]/30 rounded-lg">
                      <p className="text-2xl font-bold text-amber-400">{tenantDetails.stats?.orders_today || 0}</p>
                      <p className="text-sm text-gray-400">{t('طلبات اليوم')}</p>
                    </div>
                    <div className="text-center p-4 bg-[#1A284E]/30 rounded-lg">
                      <p className="text-2xl font-bold text-yellow-400">{formatPrice(tenantDetails.stats?.total_sales || 0)}</p>
                      <p className="text-sm text-gray-400">{t('إجمالي المبيعات')}</p>
                    </div>
                  </div>
                </div>

                {/* قائمة المستخدمين */}
                {tenantDetails.users && tenantDetails.users.length > 0 && (
                  <div className="space-y-4">
                    <h3 className="font-bold text-amber-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                      <Users className="h-4 w-4" />
                      {t('المستخدمين')} ({tenantDetails.users.length})
                    </h3>
                    <div className="max-h-40 overflow-y-auto space-y-2">
                      {tenantDetails.users.map((user, idx) => (
                        <div key={idx} className="flex justify-between items-center p-2 bg-[#1A284E]/30 rounded text-sm">
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-gray-400" />
                            <span>{user.full_name || user.username}</span>
                          </div>
                          <Badge className="text-xs">
                            {user.role === 'admin' || user.role === 'general_manager' ? t('مدير') : 
                             user.role === 'manager' ? t('مشرف') : 
                             user.role === 'cashier' ? t('كاشير') : user.role}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* قائمة الفروع */}
                {tenantDetails.branches && tenantDetails.branches.length > 0 && (
                  <div className="space-y-4">
                    <h3 className="font-bold text-green-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                      <Building2 className="h-4 w-4" />
                      {t('الفروع')} ({tenantDetails.branches.length})
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {tenantDetails.branches.map((branch, idx) => (
                        <div key={idx} className="flex items-center gap-2 p-2 bg-[#1A284E]/30 rounded text-sm">
                          <div className={`w-2 h-2 rounded-full ${branch.is_active ? 'bg-green-500' : 'bg-red-500'}`} />
                          <span>{branch.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* الشعار إن وجد */}
                {(tenantDetails.tenant?.logo_url || selectedTenant?.logo_url) && (
                  <div className="space-y-4">
                    <h3 className="font-bold text-amber-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                      <ImageIcon className="h-4 w-4" />
                      {t('شعار المطعم')}
                    </h3>
                    <div className="flex justify-center">
                      <img 
                        src={(tenantDetails.tenant?.logo_url || selectedTenant?.logo_url).startsWith('/api') 
                          ? `${API}${(tenantDetails.tenant?.logo_url || selectedTenant?.logo_url).replace('/api', '')}` 
                          : (tenantDetails.tenant?.logo_url || selectedTenant?.logo_url)} 
                        alt="Logo" 
                        className="h-24 w-24 object-contain bg-[#1A284E]/50 rounded-lg p-2"
                      />
                    </div>
                  </div>
                )}

                {/* إدارة الأجهزة المرخصة */}
                <div className="space-y-4">
                  <div className="flex justify-between items-center border-b border-[#2A3A66] pb-2">
                    <h3 className="font-bold text-orange-400 flex items-center gap-2">
                      <Monitor className="h-4 w-4" />
                      {t('الأجهزة المرخصة')}
                    </h3>
                    <span className="text-sm text-gray-400">
                      {tenantDetails.devices?.length || 0} / {tenantDetails.tenant?.max_devices || 5}
                    </span>
                  </div>
                  
                  {/* تعديل الحد الأقصى للأجهزة */}
                  <div className="flex items-center gap-4 p-3 bg-[#1A284E]/30 rounded-lg">
                    <span className="text-gray-400">{t('الحد الأقصى للأجهزة')}:</span>
                    <div className="flex items-center gap-2">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="h-8 w-8 p-0 border-[#2A3A66]"
                        onClick={async () => {
                          const currentMax = tenantDetails.tenant?.max_devices || 5;
                          if (currentMax > 1) {
                            try {
                              await axios.put(`${API}/super-admin/tenants/${selectedTenant.id}/max-devices`, { max_devices: currentMax - 1 });
                              setTenantDetails(prev => ({
                                ...prev,
                                tenant: { ...prev.tenant, max_devices: currentMax - 1 }
                              }));
                              toast.success(t('تم تحديث الحد الأقصى'));
                            } catch (err) {
                              toast.error(t('فشل التحديث'));
                            }
                          }
                        }}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="font-bold text-lg w-8 text-center">{tenantDetails.tenant?.max_devices || 5}</span>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="h-8 w-8 p-0 border-[#2A3A66]"
                        onClick={async () => {
                          const currentMax = tenantDetails.tenant?.max_devices || 5;
                          try {
                            await axios.put(`${API}/super-admin/tenants/${selectedTenant.id}/max-devices`, { max_devices: currentMax + 1 });
                            setTenantDetails(prev => ({
                              ...prev,
                              tenant: { ...prev.tenant, max_devices: currentMax + 1 }
                            }));
                            toast.success(t('تم تحديث الحد الأقصى'));
                          } catch (err) {
                            toast.error(t('فشل التحديث'));
                          }
                        }}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {/* قائمة الأجهزة */}
                  {tenantDetails.devices && tenantDetails.devices.length > 0 ? (
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {tenantDetails.devices.map((device, idx) => (
                        <div key={idx} className="flex justify-between items-center p-3 bg-[#1A284E]/30 rounded-lg">
                          <div className="flex items-center gap-3">
                            <div className={`w-3 h-3 rounded-full ${device.is_active ? 'bg-green-500' : 'bg-red-500'}`} />
                            <div>
                              <p className="font-medium text-sm">{device.device_id?.slice(0, 20)}...</p>
                              <p className="text-xs text-gray-400">
                                {t('تم التفعيل')}: {device.activated_at ? new Date(device.activated_at).toLocaleDateString('ar-IQ') : '-'}
                              </p>
                            </div>
                          </div>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-red-400 hover:text-red-300 hover:bg-red-500/20"
                            onClick={async () => {
                              if (confirm(t('هل تريد إلغاء ترخيص هذا الجهاز؟'))) {
                                try {
                                  const token = localStorage.getItem('super_admin_token');
                                  const headers = { Authorization: `Bearer ${token}` };
                                  await axios.delete(`${API}/super-admin/tenants/${selectedTenant.id}/devices/${device.device_id}`, { headers });
                                  setTenantDetails(prev => ({
                                    ...prev,
                                    devices: prev.devices.filter(d => d.device_id !== device.device_id)
                                  }));
                                  toast.success(t('تم إلغاء الترخيص'));
                                } catch (err) {
                                  toast.error(t('فشل إلغاء الترخيص'));
                                }
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-gray-500 py-4">{t('لا توجد أجهزة مرخصة')}</p>
                  )}
                </div>
              </>
            ) : (
              <div className="text-center py-8">
                <RefreshCw className="h-8 w-8 animate-spin mx-auto text-gray-400" />
                <p className="text-gray-400 mt-2">{t('جاري تحميل البيانات...')}</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTenantDetails(false)} className="border-[#2A3A66]">
              {t('إغلاق')}
            </Button>
            <Button onClick={() => { setShowTenantDetails(false); openEditTenant(selectedTenant); }} className="bg-blue-600 hover:bg-blue-700">
              <Edit className="h-4 w-4 ml-2" />
              {t('تعديل البيانات')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: إعدادات الفواتير */}
      <Dialog open={showInvoiceSettings} onOpenChange={setShowInvoiceSettings}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-2">
              <Settings className="h-5 w-5 text-amber-400" />
              {t('إعدادات النظام الرئيسي')}
            </DialogTitle>
            <DialogDescription className="text-gray-400">
              {t('تخصيص هوية النظام، إعدادات الفواتير، وصفحة الدخول')}
            </DialogDescription>
          </DialogHeader>
          
          <Tabs defaultValue="identity" className="w-full">
            <TabsList className="grid w-full grid-cols-6 bg-[#1A284E]/50">
              <TabsTrigger value="identity" className="data-[state=active]:bg-amber-600">
                <Crown className="h-4 w-4 ml-2" />
                {t('هوية النظام')}
              </TabsTrigger>
              <TabsTrigger value="owner" className="data-[state=active]:bg-amber-600">
                <User className="h-4 w-4 ml-2" />
                {t('إعدادات المالك')}
              </TabsTrigger>
              <TabsTrigger value="email" className="data-[state=active]:bg-amber-600" data-testid="email-settings-tab">
                <Mail className="h-4 w-4 ml-2" />
                {t('البريد الإلكتروني')}
              </TabsTrigger>
              <TabsTrigger value="notifications" className="data-[state=active]:bg-amber-600" data-testid="notifications-prefs-tab">
                <Bell className="h-4 w-4 ml-2" />
                {t('إشعارات المالك')}
              </TabsTrigger>
              <TabsTrigger value="invoice" className="data-[state=active]:bg-amber-600">
                <Receipt className="h-4 w-4 ml-2" />
                {t('إعدادات الفواتير')}
              </TabsTrigger>
              <TabsTrigger value="login" className="data-[state=active]:bg-amber-600">
                <Palette className="h-4 w-4 ml-2" />
                {t('صفحة الدخول')}
              </TabsTrigger>
            </TabsList>

            {/* تبويب هوية النظام */}
            <TabsContent value="identity" className="space-y-6 mt-4">
              <div className="space-y-4">
                <h3 className="font-bold text-amber-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                  <Crown className="h-4 w-4" />
                  {t('هوية النظام الرئيسي')}
                </h3>
                <p className="text-sm text-gray-400">{t('التحكم في اسم النظام وهوية لوحة التحكم')}</p>
                
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('اسم النظام (يظهر في Dashboard)')}</Label>
                    <Input
                      type="text"
                      placeholder="Maestro EGP"
                      value={invoiceSettings.system_name || ''}
                      onChange={(e) => setInvoiceSettings({...invoiceSettings, system_name: e.target.value})}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-gray-300">{t('الاسم بالعربي (اختياري)')}</Label>
                      <Input
                        type="text"
                        placeholder={t('نظام إدارة المؤسسات')}
                        value={invoiceSettings.system_name_ar || ''}
                        onChange={(e) => setInvoiceSettings({...invoiceSettings, system_name_ar: e.target.value})}
                        className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-gray-300">{t('الاسم بالإنجليزي (اختياري)')}</Label>
                      <Input
                        type="text"
                        placeholder="Restaurant Management System"
                        value={invoiceSettings.system_name_en || ''}
                        onChange={(e) => setInvoiceSettings({...invoiceSettings, system_name_en: e.target.value})}
                        className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                        dir="ltr"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-4 mt-6">
                  <h4 className="font-medium text-green-400 flex items-center gap-2">
                    <ImageIcon className="h-4 w-4" />
                    {t('شعار النظام')}
                  </h4>
                  <div className="flex items-center gap-4">
                    <div className="w-32 h-32 bg-[#1A284E]/50 rounded-lg flex items-center justify-center border-2 border-dashed border-[#2A3A66]">
                      {invoiceSettings.system_logo_url ? (
                        <img 
                          src={invoiceSettings.system_logo_url.startsWith('/api') 
                            ? `${API}${invoiceSettings.system_logo_url.replace('/api', '')}` 
                            : invoiceSettings.system_logo_url} 
                          alt="Logo" 
                          className="w-full h-full object-contain p-2"
                        />
                      ) : (
                        <div className="text-center">
                          <ImageIcon className="h-10 w-10 text-gray-500 mx-auto" />
                          <p className="text-xs text-gray-500 mt-1">{t('لا يوجد شعار')}</p>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 space-y-3">
                      <Input
                        type="text"
                        placeholder={t('رابط الشعار (URL)')}
                        value={invoiceSettings.system_logo_url || ''}
                        onChange={(e) => setInvoiceSettings({...invoiceSettings, system_logo_url: e.target.value})}
                        className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                        dir="ltr"
                      />
                      <div className="relative">
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          id="system-logo-upload-1"
                          onChange={(e) => {
                            const file = e.target.files[0];
                            if (file) {
                              uploadSystemLogo(file);
                            }
                          }}
                        />
                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            className="border-[#2A3A66] flex-1"
                            disabled={uploadingSystemLogo}
                            onClick={() => document.getElementById('system-logo-upload-1').click()}
                          >
                            {uploadingSystemLogo ? (
                              <>
                                <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                                {t('جاري الرفع')}...
                              </>
                            ) : (
                              <>
                                <Upload className="h-4 w-4 ml-2" />
                                {t('رفع مباشر')}
                              </>
                            )}
                          </Button>
                          <Button 
                            variant="default" 
                            className="bg-blue-600 hover:bg-blue-700"
                            onClick={() => openImageCropper('system', 1, t('قص شعار النظام'))}
                          >
                            <Crop className="h-4 w-4 ml-2" />
                            {t('قص وتعديل')}
                          </Button>
                        </div>
                      </div>
                      <p className="text-xs text-gray-500">{t('أدخل رابط صورة الشعار أو قم برفع/قص صورة جديدة')}</p>
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* تبويب إعدادات المالك */}
            <TabsContent value="owner" className="space-y-6 mt-4">
              <div className="space-y-4">
                <h3 className="font-bold text-blue-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                  <User className="h-4 w-4" />
                  {t('بيانات المالك')} (Super Admin)
                </h3>
                <p className="text-sm text-gray-400">{t('تغيير بيانات تسجيل الدخول للمالك')}</p>
                
                {/* 🚨 تنبيه إذا وُجد أكثر من حساب سوبر أدمن */}
                {(ownerSettings?.other_super_admins_count || 0) > 0 && (
                  <div className="bg-red-900/30 border border-red-500 rounded-lg p-4 flex items-start gap-3" data-testid="other-super-admins-warning">
                    <div className="text-red-400 text-2xl">⚠️</div>
                    <div className="flex-1">
                      <div className="font-bold text-red-300">
                        {t('يوجد')} {ownerSettings.other_super_admins_count} {t('حساب سوبر أدمن آخر في النظام')}
                      </div>
                      <div className="text-sm text-red-200/80 mt-1">
                        {t('وجود حسابات سوبر أدمن متعددة يمكن أن يسبب مشاكل أمنية. احذفها للاحتفاظ بحسابك فقط.')}
                      </div>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="mt-3"
                        data-testid="delete-other-super-admins-btn"
                        onClick={async () => {
                          if (!window.confirm(t('هل أنت متأكد من حذف جميع حسابات السوبر أدمن الأخرى؟ لا يمكن التراجع.'))) return;
                          try {
                            const res = await axios.delete(`${API}/super-admin/other-super-admins`, {
                              headers: { Authorization: `Bearer ${token}` }
                            });
                            toast.success(res.data.message || t('تم الحذف بنجاح'));
                            fetchOwnerSettings();
                          } catch (e) {
                            toast.error(getErrorMessage(e) || t('فشل الحذف'));
                          }
                        }}
                      >
                        🗑️ {t('حذف جميع الحسابات الأخرى')}
                      </Button>
                    </div>
                  </div>
                )}
                
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('البريد الإلكتروني الحالي')}</Label>
                    <Input
                      type="email"
                      value={ownerSettings?.email || ''}
                      disabled
                      className="bg-[#1A284E]/30 border-[#2A3A66] text-gray-400"
                      dir="ltr"
                      data-testid="owner-current-email"
                    />
                    <p className="text-xs text-gray-500">{t('لا يمكن تغيير البريد الإلكتروني')}</p>
                  </div>
                  
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('كلمة المرور الجديدة')}</Label>
                    <Input
                      type="password"
                      placeholder={t('اترك فارغاً إذا لم ترغب بالتغيير')}
                      value={newOwnerPassword}
                      onChange={(e) => setNewOwnerPassword(e.target.value)}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                      dir="ltr"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('تأكيد كلمة المرور الجديدة')}</Label>
                    <Input
                      type="password"
                      placeholder={t('أعد كتابة كلمة المرور')}
                      value={confirmOwnerPassword}
                      onChange={(e) => setConfirmOwnerPassword(e.target.value)}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                      dir="ltr"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('المفتاح السري الجديد')}</Label>
                    <Input
                      type="text"
                      placeholder={t('اترك فارغاً إذا لم ترغب بالتغيير')}
                      value={newOwnerSecretKey}
                      onChange={(e) => setNewOwnerSecretKey(e.target.value)}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                      dir="ltr"
                    />
                    <p className="text-xs text-gray-500">{t('المفتاح السري يُستخدم لتسجيل الدخول كمالك')}</p>
                  </div>
                </div>
                
                <Button 
                  onClick={updateOwnerSettings}
                  disabled={savingOwnerSettings}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                >
                  {savingOwnerSettings ? (
                    <>
                      <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                      {t('جاري الحفظ')}...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 ml-2" />
                      {t('حفظ إعدادات المالك')}
                    </>
                  )}
                </Button>
              </div>

              {/* إعدادات عرض العملة للمالك */}
              <div className="space-y-4 mt-6 pt-6 border-t border-[#2A3A66]">
                <h3 className="font-bold text-green-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                  <DollarSign className="h-4 w-4" />
                  {t('إعدادات عرض المبيعات')}
                </h3>
                <p className="text-sm text-gray-400">{t('تحديد العملة التي تريد عرض المبيعات بها (سيتم تحويل جميع العملات تلقائياً)')}</p>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 bg-[#0F1A3A]/50 rounded-lg border border-[#2A3A66]">
                    <Label className="text-gray-300 flex items-center gap-2 mb-3">
                      <Globe className="h-4 w-4 text-blue-400" />
                      {t('عملة العرض الرئيسية')}
                    </Label>
                    <select
                      value={localStorage.getItem('owner_display_currency') || 'IQD'}
                      onChange={(e) => {
                        localStorage.setItem('owner_display_currency', e.target.value);
                        toast.success(t('تم تغيير عملة العرض'));
                      }}
                      className="w-full px-3 py-2 bg-[#1A284E] border border-[#2A3A66] rounded-lg text-white"
                    >
                      <option value="IQD">🇮🇶 {t('دينار عراقي')} (IQD)</option>
                      <option value="USD">🇺🇸 {t('دولار أمريكي')} ($)</option>
                      <option value="SAR">🇸🇦 {t('ريال سعودي')} (SAR)</option>
                      <option value="AED">🇦🇪 {t('درهم إماراتي')} (AED)</option>
                      <option value="EGP">🇪🇬 {t('جنيه مصري')} (EGP)</option>
                    </select>
                    <p className="text-xs text-gray-500 mt-2">{t('جميع المبيعات ستُعرض بهذه العملة')}</p>
                  </div>
                  
                  <div className="p-4 bg-[#0F1A3A]/50 rounded-lg border border-[#2A3A66]">
                    <Label className="text-gray-300 flex items-center gap-2 mb-3">
                      <Languages className="h-4 w-4 text-amber-400" />
                      {t('لغة لوحة التحكم')}
                    </Label>
                    <select
                      value={localStorage.getItem('owner_language') || 'ar'}
                      onChange={(e) => {
                        localStorage.setItem('owner_language', e.target.value);
                        toast.success(t('تم تغيير اللغة'));
                        setTimeout(() => window.location.reload(), 1000);
                      }}
                      className="w-full px-3 py-2 bg-[#1A284E] border border-[#2A3A66] rounded-lg text-white"
                    >
                      <option value="ar">العربية</option>
                      <option value="en">English</option>
                      <option value="ku">کوردی</option>
                    </select>
                    <p className="text-xs text-gray-500 mt-2">{t('لغة واجهة لوحة التحكم')}</p>
                  </div>
                </div>

                <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                  <p className="text-sm text-blue-400 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    <strong>{t('ملاحظة:')}</strong> {t('عند استخدام عملاء بعملات مختلفة، سيتم تحويل جميع المبالغ تلقائياً إلى العملة المحددة أعلاه')}
                  </p>
                </div>
              </div>
            </TabsContent>

            {/* تبويب البريد الإلكتروني (إرسال + استقبال) */}
            <TabsContent value="email" className="space-y-6 mt-4">
              <div className="space-y-4">
                <h3 className="font-bold text-amber-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                  <Mail className="h-4 w-4" />
                  {t('إعدادات البريد الإلكتروني (الإرسال والاستقبال)')}
                </h3>
                <p className="text-sm text-gray-400">
                  {t('اربط بريد نظامك (Namecheap Private Email أو أي خادم). عند إنشاء أي عميل جديد تُرسَل بياناته تلقائياً، ويمكنك متابعة الرسائل الواردة هنا.')}
                </p>

                {/* حالة الاتصال */}
                <div className={`p-3 rounded-lg border flex items-center gap-2 ${emailSettings.configured ? 'bg-green-500/10 border-green-500/30' : 'bg-yellow-500/10 border-yellow-500/30'}`} data-testid="email-status-banner">
                  <div className={`h-2.5 w-2.5 rounded-full ${emailSettings.configured ? 'bg-green-400' : 'bg-yellow-400'}`} />
                  <span className={`text-sm ${emailSettings.configured ? 'text-green-400' : 'text-yellow-400'}`}>
                    {emailSettings.configured ? t('البريد مُفعّل وجاهز للإرسال والاستقبال ✅') : t('لم يكتمل الإعداد — أدخل البريد وكلمة المرور ثم احفظ')}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('البريد الإلكتروني (اسم المستخدم)')}</Label>
                    <Input
                      type="email" dir="ltr" placeholder="owner@maestroegp.com"
                      value={emailSettings.smtp_user || ''}
                      onChange={(e) => setEmailSettings({ ...emailSettings, smtp_user: e.target.value, sender_email: e.target.value })}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                      data-testid="email-user-input"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('كلمة مرور البريد')}</Label>
                    <Input
                      type="password" dir="ltr"
                      placeholder={emailSettings.password_set ? '•••••••• (' + t('محفوظة') + ')' : t('كلمة مرور صندوق البريد')}
                      value={emailPassword}
                      onChange={(e) => setEmailPassword(e.target.value)}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                      data-testid="email-password-input"
                    />
                    <p className="text-xs text-gray-500">{t('نفس كلمة المرور التي تفتح بها بريدك على privateemail.com')}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('اسم المُرسِل (يظهر للمستلم)')}</Label>
                    <Input
                      type="text" placeholder="Maestro EGP"
                      value={emailSettings.from_name || ''}
                      onChange={(e) => setEmailSettings({ ...emailSettings, from_name: e.target.value })}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                      data-testid="email-fromname-input"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label className="text-gray-300">{t('خادم البريد (SMTP)')}</Label>
                      <Input
                        type="text" dir="ltr" placeholder="mail.privateemail.com"
                        value={emailSettings.smtp_host || ''}
                        onChange={(e) => setEmailSettings({ ...emailSettings, smtp_host: e.target.value })}
                        className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                        data-testid="email-host-input"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-gray-300">{t('المنفذ')}</Label>
                      <Input
                        type="number" dir="ltr" placeholder="465"
                        value={emailSettings.smtp_port || 465}
                        onChange={(e) => setEmailSettings({ ...emailSettings, smtp_port: parseInt(e.target.value) || 465 })}
                        className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                        data-testid="email-port-input"
                      />
                    </div>
                  </div>
                </div>

                <Button
                  onClick={saveEmailSettings}
                  disabled={savingEmail}
                  className="w-full bg-amber-600 hover:bg-amber-700"
                  data-testid="save-email-settings-btn"
                >
                  {savingEmail ? (<><Loader2 className="h-4 w-4 ml-2 animate-spin" />{t('جاري الحفظ')}...</>) : (<><Save className="h-4 w-4 ml-2" />{t('حفظ إعدادات البريد')}</>)}
                </Button>

                {/* 📧 بريد الاسترداد (يستلم رموز 2FA + إشعارات المالك الحرجة) */}
                <div className="space-y-3 mt-4 pt-4 border-t border-[#2A3A66]" data-testid="recovery-emails-panel">
                  <h4 className="font-medium text-purple-400 flex items-center gap-2">
                    <Mail className="h-4 w-4" />
                    {t('بريد استرداد المالك')}
                  </h4>
                  <p className="text-xs text-gray-400 leading-relaxed">
                    {t('هذه العناوين تستلم رموز التحقق عند دخولك من جهاز جديد + إشعارات الأمن الحرجة + تنبيهات الورديات المنسية. بحد أقصى 5 عناوين — أدخلها مفصولة بفاصلة أو سطر جديد.')}
                  </p>
                  <textarea
                    dir="ltr"
                    rows={3}
                    placeholder="owner@maestroegp.com, Moataz0111@gmail.com"
                    value={(emailSettings.recovery_emails || []).join('\n')}
                    onChange={(e) => setEmailSettings({ ...emailSettings, recovery_emails: e.target.value.split(/[,\n]/).map(x => x.trim()).filter(Boolean) })}
                    className="w-full bg-[#1A284E]/50 border border-[#2A3A66] text-white rounded-md px-3 py-2 text-sm"
                    data-testid="recovery-emails-textarea"
                  />
                  <div className="flex items-center gap-2 flex-wrap">
                    {(emailSettings.recovery_emails || []).map((em, idx) => (
                      <span key={idx} className="text-xs bg-purple-900/40 border border-purple-500/40 rounded px-2 py-0.5 text-purple-200" dir="ltr">
                        {em}
                      </span>
                    ))}
                  </div>
                  <Button
                    onClick={saveEmailSettings}
                    disabled={savingEmail || !(emailSettings.recovery_emails || []).length}
                    className="w-full bg-purple-600 hover:bg-purple-500"
                    data-testid="save-recovery-emails-btn"
                    size="sm"
                  >
                    <Save className="h-4 w-4 ml-2" />
                    {t('حفظ بريد الاسترداد')}
                  </Button>
                </div>

                {/* اختبار الإرسال */}
                <div className="space-y-3 mt-4 pt-4 border-t border-[#2A3A66]">
                  <h4 className="font-medium text-blue-400 flex items-center gap-2">
                    <Send className="h-4 w-4" />
                    {t('اختبار الإرسال')}
                  </h4>
                  <div className="flex gap-2 flex-col sm:flex-row">
                    <Input
                      type="email" dir="ltr" placeholder={t('أدخل بريداً لإرسال رسالة اختبارية')}
                      value={testEmailAddr}
                      onChange={(e) => setTestEmailAddr(e.target.value)}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-white flex-1"
                      data-testid="test-email-input"
                    />
                    <Button
                      onClick={sendTestEmail}
                      disabled={testingEmail}
                      className="bg-blue-600 hover:bg-blue-700 whitespace-nowrap"
                      data-testid="send-test-email-btn"
                    >
                      {testingEmail ? (<><Loader2 className="h-4 w-4 ml-2 animate-spin" />{t('جاري الإرسال')}...</>) : (<><Send className="h-4 w-4 ml-2" />{t('إرسال اختبار')}</>)}
                    </Button>
                  </div>
                </div>

                {/* صندوق الوارد (استقبال) */}
                <div className="space-y-3 mt-4 pt-4 border-t border-[#2A3A66]">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-green-400 flex items-center gap-2">
                      <Mail className="h-4 w-4" />
                      {t('صندوق الوارد')}
                    </h4>
                    <Button
                      onClick={fetchInbox}
                      disabled={loadingInbox}
                      variant="outline"
                      className="border-[#2A3A66] text-sm"
                      data-testid="refresh-inbox-btn"
                    >
                      {loadingInbox ? (<><Loader2 className="h-4 w-4 ml-2 animate-spin" />{t('جاري التحميل')}...</>) : (<>🔄 {t('تحديث الوارد')}</>)}
                    </Button>
                  </div>
                  <div className="space-y-2 max-h-80 overflow-y-auto" data-testid="inbox-list">
                    {inboxMessages.length === 0 ? (
                      <p className="text-sm text-gray-500 text-center py-6">{t('اضغط "تحديث الوارد" لجلب رسائلك')}</p>
                    ) : (
                      inboxMessages.map((m, idx) => (
                        <div
                          key={idx}
                          onClick={() => setSelectedMessage(m)}
                          className={`p-3 rounded-lg border cursor-pointer hover:bg-[#1A284E]/40 transition-colors ${m.unread ? 'bg-[#1A284E]/30 border-amber-500/40' : 'bg-[#0F1A3A]/40 border-[#2A3A66]'}`}
                          data-testid={`inbox-message-${idx}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-white truncate" dir="ltr">{m.from_name || m.from || t('غير معروف')}</span>
                            <span className="text-xs text-gray-500 whitespace-nowrap">{m.date || ''}</span>
                          </div>
                          <p className="text-sm text-gray-300 truncate mt-1">{m.subject || t('(بلا عنوان)')}</p>
                          <p className="text-xs text-gray-500 truncate mt-0.5">{m.snippet || ''}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                  <p className="text-sm text-blue-400 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    <span><strong>{t('Namecheap Private Email:')}</strong> {t('الخادم mail.privateemail.com، منفذ الإرسال 465. كلمة المرور هي نفسها كلمة مرور بريدك.')}</span>
                  </p>
                </div>
              </div>
            </TabsContent>


            {/* تبويب إشعارات المالك (شفت / سلامة / …) */}
            <TabsContent value="notifications" className="space-y-6 mt-4">
              <NotificationPrefsPanel />
            </TabsContent>


            {/* تبويب إعدادات الفواتير */}
            <TabsContent value="invoice" className="space-y-6 mt-4">
              {/* شعار الفواتير */}
              <div className="space-y-4">
                <h3 className="font-bold text-green-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                  <ImageIcon className="h-4 w-4" />
                  {t('شعار النظام (يظهر في جميع الفواتير)')}
                </h3>
                <div className="flex items-center gap-4">
                  <div className="w-24 h-24 bg-[#1A284E]/50 rounded-lg flex items-center justify-center border-2 border-dashed border-[#2A3A66]">
                    {invoiceSettings.system_logo_url ? (
                      <img 
                        src={invoiceSettings.system_logo_url.startsWith('/api') 
                          ? `${API}${invoiceSettings.system_logo_url.replace('/api', '')}` 
                          : invoiceSettings.system_logo_url} 
                        alt="Logo" 
                        className="w-full h-full object-contain p-2"
                      />
                    ) : (
                      <ImageIcon className="h-8 w-8 text-gray-500" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      id="system-logo-upload-2"
                      onChange={(e) => {
                        const file = e.target.files[0];
                        if (file) {
                          uploadSystemLogo(file);
                        }
                      }}
                    />
                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        className="border-[#2A3A66]"
                        disabled={uploadingSystemLogo}
                        onClick={() => document.getElementById('system-logo-upload-2').click()}
                      >
                        {uploadingSystemLogo ? (
                          <>
                            <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                            {t('جاري الرفع...')}
                          </>
                        ) : (
                          <>
                            <Upload className="h-4 w-4 ml-2" />
                            {t('رفع مباشر')}
                          </>
                        )}
                      </Button>
                      <Button 
                        variant="default" 
                        className="bg-blue-600 hover:bg-blue-700"
                        onClick={() => openImageCropper('system', 1, t('قص شعار الفواتير'))}
                      >
                        <Crop className="h-4 w-4 ml-2" />
                        {t('قص وتعديل')}
                      </Button>
                    </div>
                    <p className="text-xs text-gray-500">{t('سيظهر هذا الشعار في جميع فواتير العملاء')}</p>
                  </div>
                </div>
              </div>

              {/* بيانات الاتصال */}
              <div className="space-y-4">
                <h3 className="font-bold text-blue-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                  <Phone className="h-4 w-4" />
                  {t('بيانات الاتصال')}
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('هاتف النظام 1')}</Label>
                    <Input
                      type="text"
                      placeholder="01234567890"
                      value={invoiceSettings.system_phone || ''}
                      onChange={(e) => setInvoiceSettings({...invoiceSettings, system_phone: e.target.value})}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                      dir="ltr"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('هاتف النظام 2')}</Label>
                    <Input
                      type="text"
                      placeholder="01234567890"
                      value={invoiceSettings.system_phone2 || ''}
                      onChange={(e) => setInvoiceSettings({...invoiceSettings, system_phone2: e.target.value})}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                      dir="ltr"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('البريد الإلكتروني')}</Label>
                    <Input
                      type="email"
                      placeholder="info@example.com"
                      value={invoiceSettings.system_email || ''}
                      onChange={(e) => setInvoiceSettings({...invoiceSettings, system_email: e.target.value})}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                      dir="ltr"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('الموقع الإلكتروني')}</Label>
                    <Input
                      type="url"
                      placeholder="https://example.com"
                      value={invoiceSettings.system_website || ''}
                      onChange={(e) => setInvoiceSettings({...invoiceSettings, system_website: e.target.value})}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                      dir="ltr"
                    />
                  </div>
                </div>
              </div>

              {/* محتوى الفاتورة */}
              <div className="space-y-4">
                <h3 className="font-bold text-yellow-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                  <FileText className="h-4 w-4" />
                  {t('محتوى الفاتورة')}
                </h3>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('رسالة الشكر (أسفل الفاتورة)')}</Label>
                    <Input
                      type="text"
                      placeholder={t('شكراً لزيارتكم')}
                      value={invoiceSettings.thank_you_message || ''}
                      onChange={(e) => setInvoiceSettings({...invoiceSettings, thank_you_message: e.target.value})}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('نص إضافي في التذييل')}</Label>
                    <Input
                      type="text"
                      placeholder={t('مثال: تابعونا على مواقع التواصل')}
                      value={invoiceSettings.footer_text || ''}
                      onChange={(e) => setInvoiceSettings({...invoiceSettings, footer_text: e.target.value})}
                      className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                    />
                  </div>
                </div>
              </div>

              {/* خيارات العرض */}
              <div className="flex items-center justify-between p-3 bg-[#1A284E]/30 rounded-lg">
                <div>
                  <p className="font-medium">{t('إظهار شعار وبيانات النظام في الفواتير')}</p>
                  <p className="text-sm text-gray-400">{t('سيظهر الشعار وبيانات الاتصال في جميع فواتير العملاء')}</p>
                </div>
                <Switch
                  checked={invoiceSettings.show_system_branding}
                  onCheckedChange={(checked) => setInvoiceSettings({...invoiceSettings, show_system_branding: checked})}
                />
              </div>

              {/* معاينة الفاتورة */}
              <div className="space-y-4">
                <h3 className="font-bold text-green-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                  <Eye className="h-4 w-4" />
                  {t('معاينة الفاتورة')}
                </h3>
                <div className="bg-white text-black p-4 rounded-lg text-center max-w-xs mx-auto" dir="rtl">
                  {invoiceSettings.show_system_branding && invoiceSettings.system_logo_url && (
                    <img 
                      src={invoiceSettings.system_logo_url.startsWith('/api') 
                        ? `${API}${invoiceSettings.system_logo_url.replace('/api', '')}` 
                        : invoiceSettings.system_logo_url}
                      alt="Logo" 
                      className="h-12 mx-auto mb-2"
                    />
                  )}
                  <p className="font-bold text-lg">{t('[ اسم المطعم ]')}</p>
                  <p className="text-xs text-gray-600">{t('[ عنوان المطعم ]')}</p>
                  <hr className="my-2" />
                  <p className="text-xs text-gray-500">{t('... الأصناف والأسعار ...')}</p>
                  <hr className="my-2" />
                  <p className="text-xs text-gray-500">{t('... المجموع الإجمالي ...')}</p>
                  <hr className="my-2" />
                  <p className="text-sm font-medium">{invoiceSettings.thank_you_message || t('شكراً لزيارتكم')}</p>
                  {invoiceSettings.footer_text && (
                    <p className="text-xs text-gray-500 mt-1">{invoiceSettings.footer_text}</p>
                  )}
                </div>
              </div>
            </TabsContent>

            {/* تبويب صفحة الدخول */}
            <TabsContent value="login" className="space-y-6 mt-4">
              <div className="space-y-4">
                <h3 className="font-bold text-blue-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                  <Palette className="h-4 w-4" />
                  {t('خلفيات صفحة الدخول')}
                </h3>
                <p className="text-sm text-gray-400">{t('التحكم في مظهر صفحة تسجيل الدخول')}</p>

                {/* خيارات الحركة */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center justify-between p-3 bg-[#1A284E]/30 rounded-lg">
                    <div>
                      <p className="font-medium">{t('تفعيل الحركة')}</p>
                      <p className="text-xs text-gray-400">{t('تفعيل حركة الخلفيات')}</p>
                    </div>
                    <Switch
                      checked={backgroundSettings.animation_enabled}
                      onCheckedChange={(checked) => setBackgroundSettings({...backgroundSettings, animation_enabled: checked})}
                    />
                  </div>
                  <div className="flex items-center justify-between p-3 bg-[#1A284E]/30 rounded-lg">
                    <div>
                      <p className="font-medium">{t('تبديل تلقائي')}</p>
                      <p className="text-xs text-gray-400">{t('تبديل الخلفيات تلقائياً')}</p>
                    </div>
                    <Switch
                      checked={backgroundSettings.auto_play}
                      onCheckedChange={(checked) => setBackgroundSettings({...backgroundSettings, auto_play: checked})}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('نوع الانتقال')}</Label>
                    <Select 
                      value={backgroundSettings.transition_type} 
                      onValueChange={(value) => setBackgroundSettings({...backgroundSettings, transition_type: value})}
                    >
                      <SelectTrigger className="bg-[#1A284E]/50 border-[#2A3A66]">
                        <SelectValue placeholder={t('اختر نوع الانتقال')} />
                      </SelectTrigger>
                      <SelectContent className="bg-[#0F1A3A] border-[#2A3A66]">
                        <SelectItem value="fade">{t('Fade (تلاشي)')}</SelectItem>
                        <SelectItem value="slide">{t('Slide (انزلاق)')}</SelectItem>
                        <SelectItem value="zoom">{t('Zoom (تكبير)')}</SelectItem>
                        <SelectItem value="kenburns">Ken Burns</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('مدة الانتقال (ثواني)')}</Label>
                    <Select 
                      value={String(backgroundSettings.transition_duration || 1.5)} 
                      onValueChange={(value) => setBackgroundSettings({...backgroundSettings, transition_duration: parseFloat(value)})}
                    >
                      <SelectTrigger className="bg-[#1A284E]/50 border-[#2A3A66]">
                        <SelectValue placeholder={t('اختر مدة الانتقال')} />
                      </SelectTrigger>
                      <SelectContent className="bg-[#0F1A3A] border-[#2A3A66]">
                        <SelectItem value="0.5">{t('0.5 ثانية')}</SelectItem>
                        <SelectItem value="1">{t('1 ثانية')}</SelectItem>
                        <SelectItem value="1.5">{t('1.5 ثانية')}</SelectItem>
                        <SelectItem value="2">{t('2 ثواني')}</SelectItem>
                        <SelectItem value="2.5">{t('2.5 ثانية')}</SelectItem>
                        <SelectItem value="3">{t('3 ثواني')}</SelectItem>
                        <SelectItem value="4">{t('4 ثواني')}</SelectItem>
                        <SelectItem value="5">{t('5 ثواني')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('حركة الشعار')}</Label>
                    <Select 
                      value={backgroundSettings.logo_animation} 
                      onValueChange={(value) => setBackgroundSettings({...backgroundSettings, logo_animation: value})}
                    >
                      <SelectTrigger className="bg-[#1A284E]/50 border-[#2A3A66]">
                        <SelectValue placeholder={t('اختر حركة الشعار')} />
                      </SelectTrigger>
                      <SelectContent className="bg-[#0F1A3A] border-[#2A3A66]">
                        <SelectItem value="none">{t('بدون حركة')}</SelectItem>
                        <SelectItem value="pulse">{t('Pulse (نبض)')}</SelectItem>
                        <SelectItem value="bounce">{t('Bounce (ارتداد)')}</SelectItem>
                        <SelectItem value="fade">{t('Fade (تلاشي)')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* شعار صفحة الدخول */}
              <div className="space-y-4">
                <h3 className="font-bold text-green-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                  <ImageIcon className="h-4 w-4" />
                  {t('شعار صفحة تسجيل الدخول')}
                </h3>
                <div className="flex items-center justify-between p-3 bg-[#1A284E]/30 rounded-lg">
                  <div>
                    <p className="font-medium">{t('تفعيل شعار صفحة الدخول')}</p>
                    <p className="text-xs text-gray-400">{t('إظهار شعار مخصص في صفحة تسجيل الدخول')}</p>
                  </div>
                  <Switch
                    checked={backgroundSettings.show_logo}
                    onCheckedChange={(checked) => setBackgroundSettings({...backgroundSettings, show_logo: checked})}
                  />
                </div>
                
                {backgroundSettings.show_logo && (
                  <div className="flex items-center gap-4">
                    <div className="w-24 h-24 bg-[#1A284E]/50 rounded-lg flex items-center justify-center border-2 border-dashed border-[#2A3A66]">
                      {backgroundSettings.logo_url ? (
                        <img 
                          src={backgroundSettings.logo_url.startsWith('/api') 
                            ? `${API}${backgroundSettings.logo_url.replace('/api', '')}` 
                            : backgroundSettings.logo_url} 
                          alt="Login Logo" 
                          className="w-full h-full object-contain p-2"
                        />
                      ) : (
                        <ImageIcon className="h-8 w-8 text-gray-500" />
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <Input
                        type="text"
                        placeholder={t('رابط خارجي للشعار')}
                        value={backgroundSettings.logo_url || ''}
                        onChange={(e) => setBackgroundSettings({...backgroundSettings, logo_url: e.target.value})}
                        className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                        dir="ltr"
                      />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLoginLogoFileChange}
                        className="hidden"
                        id="login-logo-upload"
                      />
                      <div className="flex gap-2">
                        <Button 
                          variant="outline" 
                          className="border-[#2A3A66] flex-1"
                          onClick={() => document.getElementById('login-logo-upload').click()}
                          disabled={loginLogoUploading}
                        >
                          {loginLogoUploading ? (
                            <>
                              <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                              {t('جاري الرفع...')}
                            </>
                          ) : (
                            <>
                              <Upload className="h-4 w-4 ml-2" />
                              {t('رفع مباشر')}
                            </>
                          )}
                        </Button>
                        <Button 
                          variant="default" 
                          className="bg-blue-600 hover:bg-blue-700"
                          onClick={() => openImageCropper('login', 1, t('قص شعار صفحة الدخول'))}
                        >
                          <Crop className="h-4 w-4 ml-2" />
                          {t('قص وتعديل')}
                        </Button>
                      </div>
                      {loginLogoFile && (
                        <Button 
                          variant="default" 
                          className="w-full bg-green-600 hover:bg-green-700"
                          onClick={() => uploadLoginLogo(loginLogoFile)}
                          disabled={loginLogoUploading}
                        >
                          {t('تأكيد الرفع')}
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* لون التحكم */}
              <div className="space-y-4">
                <h3 className="font-bold text-amber-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                  <Palette className="h-4 w-4" />
                  {t('ألوان صفحة الدخول')}
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('لون الغطاء (Overlay Color)')}</Label>
                    <div className="flex items-center gap-3">
                      <Input
                        type="color"
                        value={backgroundSettings.overlay_color?.replace(/rgba?\([^)]+\)/, '#000000') || '#000000'}
                        onChange={(e) => {
                          const hex = e.target.value;
                          const r = parseInt(hex.slice(1, 3), 16);
                          const g = parseInt(hex.slice(3, 5), 16);
                          const b = parseInt(hex.slice(5, 7), 16);
                          setBackgroundSettings({...backgroundSettings, overlay_color: `rgba(${r},${g},${b},0.5)`});
                        }}
                        className="w-14 h-10 p-1 bg-[#1A284E]/50 border-[#2A3A66] cursor-pointer rounded"
                      />
                      <Input
                        type="text"
                        placeholder="rgba(0, 0, 0, 0.5)"
                        value={backgroundSettings.overlay_color || ''}
                        onChange={(e) => setBackgroundSettings({...backgroundSettings, overlay_color: e.target.value})}
                        className="bg-[#1A284E]/50 border-[#2A3A66] text-white flex-1"
                        dir="ltr"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-gray-300">{t('لون النص')}</Label>
                    <div className="flex items-center gap-3">
                      <Input
                        type="color"
                        value={backgroundSettings.text_color || '#ffffff'}
                        onChange={(e) => setBackgroundSettings({...backgroundSettings, text_color: e.target.value})}
                        className="w-14 h-10 p-1 bg-[#1A284E]/50 border-[#2A3A66] cursor-pointer rounded"
                      />
                      <Input
                        type="text"
                        placeholder="#ffffff"
                        value={backgroundSettings.text_color || ''}
                        onChange={(e) => setBackgroundSettings({...backgroundSettings, text_color: e.target.value})}
                        className="bg-[#1A284E]/50 border-[#2A3A66] text-white flex-1"
                        dir="ltr"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* الخلفيات */}
              <div className="space-y-4">
                <h3 className="font-bold text-yellow-400 flex items-center gap-2 border-b border-[#2A3A66] pb-2">
                  <ImageIcon className="h-4 w-4" />
                  {t('الخلفيات')} ({backgroundSettings.backgrounds?.length || 0})
                </h3>
                <div className="grid grid-cols-3 gap-4">
                  {(backgroundSettings.backgrounds || []).map((bg, idx) => {
                    const bgUrl = bg.image_url || bg.url;
                    const fullUrl = bgUrl?.startsWith('/api') 
                      ? `${API}${bgUrl.replace('/api', '')}` 
                      : bgUrl;
                    const animType = bg.animation_type || bg.animation || 'fade';
                    const isEnabled = bg.is_active !== false && bg.enabled !== false;
                    return (
                      <div key={bg.id || idx} className="relative group rounded-xl overflow-hidden bg-[#1A284E]/30">
                        {/* صورة الخلفية الكاملة */}
                        <div className="aspect-video relative">
                          <img 
                            src={fullUrl} 
                            alt={bg.title || bg.name} 
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.target.src = 'https://via.placeholder.com/400x225?text=No+Image';
                            }}
                          />
                          {/* Overlay عند التحويم */}
                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-center justify-center gap-2">
                            <Button 
                              size="sm" 
                              variant="outline"
                              className="border-white/50 text-white hover:bg-white/20"
                              onClick={() => {
                                setBackgroundSettings(prev => ({
                                  ...prev,
                                  backgrounds: prev.backgrounds.map((b, i) => 
                                    i === idx ? {...b, is_active: !isEnabled, enabled: !isEnabled} : b
                                  )
                                }));
                              }}
                            >
                              {isEnabled ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </Button>
                            <Button 
                              size="sm" 
                              variant="destructive"
                              onClick={() => {
                                if (window.confirm('هل تريد حذف هذه الخلفية؟')) {
                                  setBackgroundSettings(prev => ({
                                    ...prev,
                                    backgrounds: prev.backgrounds.filter((_, i) => i !== idx)
                                  }));
                                }
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                          {/* علامات الحالة */}
                          {isEnabled && (
                            <Badge className="absolute top-2 right-2 bg-green-500/90 text-white text-xs">{t('مفعّل')}</Badge>
                          )}
                          {!isEnabled && (
                            <Badge className="absolute top-2 right-2 bg-red-500/90 text-white text-xs">{t('معطّل')}</Badge>
                          )}
                          <Badge className="absolute top-2 left-2 bg-blue-500/90 text-white text-xs">{animType}</Badge>
                        </div>
                        {/* معلومات الخلفية */}
                        <div className="p-3 bg-[#0F1A3A]/80">
                          <p className="text-sm font-medium text-white truncate">{t(bg.title) || t(bg.name) || t('خلفية')}</p>
                        </div>
                      </div>
                    );
                  })}
                  {/* زر إضافة خلفية */}
                  <div 
                    className="aspect-video bg-[#1A284E]/30 rounded-xl flex flex-col items-center justify-center border-2 border-dashed border-[#2A3A66] cursor-pointer hover:border-amber-500 hover:bg-[#1A284E]/50 transition-all duration-300"
                    onClick={() => setShowAddBackground(true)}
                  >
                    <Plus className="h-10 w-10 text-gray-500 mb-2" />
                    <p className="text-sm text-gray-400">{t('إضافة خلفية')}</p>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setShowInvoiceSettings(false)} className="border-[#2A3A66]">
              {t('إلغاء')}</Button>
            <Button onClick={saveInvoiceSettings} className="bg-green-600 hover:bg-green-700">
              <Check className="h-4 w-4 ml-2" />
              {t('حفظ جميع الإعدادات')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog إعدادات الإشعارات */}
      <Dialog open={showNotificationSettings} onOpenChange={setShowNotificationSettings}>
        <DialogContent className="bg-[#0F1A3A] text-white max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-amber-400" />
              إعدادات الإشعارات
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            {/* التنبيه قبل انتهاء الاشتراك */}
            <div className="space-y-3">
              <Label className="text-gray-300">{t('التنبيه قبل انتهاء الاشتراك')}</Label>
              <Select 
                value={String(notificationSettings.days_before_expiry)} 
                onValueChange={(v) => setNotificationSettings({...notificationSettings, days_before_expiry: parseInt(v)})}
              >
                <SelectTrigger className="bg-[#1A284E]/50 border-[#2A3A66] text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#0F1A3A] border-[#2A3A66]">
                  <SelectItem value="3">{t('قبل 3 أيام')}</SelectItem>
                  <SelectItem value="7">{t('قبل أسبوع')}</SelectItem>
                  <SelectItem value="15">{t('قبل 15 يوم')}</SelectItem>
                  <SelectItem value="30">{t('قبل شهر')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* أنواع الإشعارات */}
            <div className="space-y-4">
              <Label className="text-gray-300">{t('أنواع الإشعارات')}</Label>
              
              <div className="flex items-center justify-between p-3 bg-[#1A284E]/30 rounded-lg opacity-50">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-blue-400" />
                  <span className="text-sm">{t('إشعارات البريد الإلكتروني')}</span>
                  <span className="text-xs text-gray-500">{t('(غير مفعل)')}</span>
                </div>
                <Switch 
                  checked={notificationSettings.email_notifications}
                  onCheckedChange={(v) => setNotificationSettings({...notificationSettings, email_notifications: v})}
                  disabled
                />
              </div>
              
              <div className="flex items-center justify-between p-3 bg-[#1A284E]/30 rounded-lg">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-amber-400" />
                  <span className="text-sm">{t('إشعارات المتصفح (Push)')}</span>
                </div>
                <Switch 
                  checked={notificationSettings.push_notifications}
                  onCheckedChange={(v) => setNotificationSettings({...notificationSettings, push_notifications: v})}
                />
              </div>
            </div>

            {/* أحداث الإشعارات */}
            <div className="space-y-4">
              <Label className="text-gray-300">{t('أحداث الإشعارات')}</Label>
              
              <div className="flex items-center justify-between p-3 bg-[#1A284E]/30 rounded-lg">
                <div className="flex items-center gap-2">
                  <Plus className="h-4 w-4 text-green-400" />
                  <span className="text-sm">{t('إشعار عند إضافة عميل جديد')}</span>
                </div>
                <Switch 
                  checked={notificationSettings.notify_new_tenant}
                  onCheckedChange={(v) => setNotificationSettings({...notificationSettings, notify_new_tenant: v})}
                />
              </div>
              
              <div className="flex items-center justify-between p-3 bg-[#1A284E]/30 rounded-lg">
                <div className="flex items-center gap-2">
                  <Power className="h-4 w-4 text-orange-400" />
                  <span className="text-sm">{t('إشعار عند تفعيل/تعطيل عميل')}</span>
                </div>
                <Switch 
                  checked={notificationSettings.notify_tenant_status}
                  onCheckedChange={(v) => setNotificationSettings({...notificationSettings, notify_tenant_status: v})}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNotificationSettings(false)} className="border-[#2A3A66]">
              {t('إلغاء')}</Button>
            <Button onClick={saveNotificationSettings} className="bg-amber-600 hover:bg-amber-700">
              <Check className="h-4 w-4 ml-2" />
              {t('حفظ الإعدادات')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog عرض رسالة واردة */}
      <Dialog open={!!selectedMessage} onOpenChange={(o) => { if (!o) setSelectedMessage(null); }}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white max-w-2xl max-h-[85vh] overflow-y-auto" data-testid="message-detail-dialog">
          <DialogHeader>
            <DialogTitle className="text-lg flex items-center gap-2">
              <Mail className="h-5 w-5 text-green-400" />
              {selectedMessage?.subject || t('(بلا عنوان)')}
            </DialogTitle>
            <DialogDescription className="text-gray-400" dir="ltr">
              {t('من')}: {selectedMessage?.from || ''} — {selectedMessage?.date || ''}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 bg-white rounded-lg p-4 text-gray-900 overflow-x-auto" dir="auto">
            {selectedMessage?.body_html ? (
              <div dangerouslySetInnerHTML={{ __html: selectedMessage.body_html }} />
            ) : (
              <pre className="whitespace-pre-wrap font-sans text-sm">{selectedMessage?.body_text || selectedMessage?.snippet || ''}</pre>
            )}
          </div>
        </DialogContent>
      </Dialog>


      {/* Dialog تعديل أسعار الاشتراكات */}
      <Dialog open={showPricesModal} onOpenChange={setShowPricesModal}>
        <DialogContent className="bg-[#0F1A3A] text-white max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-green-400" />
              {t('أسعار الاشتراكات')} ({t('بالدولار')})
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
            {/* الباقات الثلاث: ذهبي، فضي، برونزي - الترتيب دائماً Gold - Silver - Bronze من اليسار */}
            <div className="grid grid-cols-3 gap-3" style={{direction: 'ltr'}}>
              {/* باقة ذهبية */}
              <div className="space-y-2 p-3 bg-yellow-900/20 rounded-lg border border-yellow-600/30">
                <div className="flex items-center gap-2 justify-center">
                  <Label className="text-yellow-400 text-sm font-bold">🥇 {t('ذهبي')}</Label>
                </div>
                <div className="relative">
                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-green-400 text-sm">$</span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    dir="ltr"
                    value={subscriptionPrices.gold || ''}
                    onChange={(e) => setSubscriptionPrices({...subscriptionPrices, gold: parseFloat(e.target.value) || 0})}
                    className="bg-[#1A284E]/50 border-[#2A3A66] text-white pl-6 text-center"
                  />
                </div>
                <p className="text-xs text-gray-500 text-center">{t('/شهر')}</p>
              </div>

              {/* باقة فضية */}
              <div className="space-y-2 p-3 bg-gray-500/20 rounded-lg border border-gray-500/30">
                <div className="flex items-center gap-2 justify-center">
                  <Label className="text-gray-300 text-sm font-bold">🥈 {t('فضي')}</Label>
                </div>
                <div className="relative">
                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-green-400 text-sm">$</span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    dir="ltr"
                    value={subscriptionPrices.silver || ''}
                    onChange={(e) => setSubscriptionPrices({...subscriptionPrices, silver: parseFloat(e.target.value) || 0})}
                    className="bg-[#1A284E]/50 border-[#2A3A66] text-white pl-6 text-center"
                  />
                </div>
                <p className="text-xs text-gray-500 text-center">{t('/شهر')}</p>
              </div>

              {/* باقة برونزية */}
              <div className="space-y-2 p-3 bg-amber-900/20 rounded-lg border border-amber-700/30">
                <div className="flex items-center gap-2 justify-center">
                  <Label className="text-amber-400 text-sm font-bold">🥉 {t('برونزي')}</Label>
                </div>
                <div className="relative">
                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-green-400 text-sm">$</span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    dir="ltr"
                    value={subscriptionPrices.bronze || ''}
                    onChange={(e) => setSubscriptionPrices({...subscriptionPrices, bronze: parseFloat(e.target.value) || 0})}
                    className="bg-[#1A284E]/50 border-[#2A3A66] text-white pl-6 text-center"
                  />
                </div>
                <p className="text-xs text-gray-500 text-center">{t('/شهر')}</p>
              </div>
            </div>

            {/* ملخص الأسعار السنوية - محسوب تلقائياً */}
            <div className="bg-[#1A284E]/30 rounded-lg p-4">
              <p className="text-sm text-gray-400 mb-3">{t('ملخص الأسعار السنوية:')}</p>
              <div className="grid grid-cols-3 gap-3 text-sm" style={{direction: 'ltr'}}>
                <div className="text-center p-2 bg-yellow-900/30 rounded-lg">
                  <span className="text-yellow-400 block">🥇 {t('ذهبي')}</span>
                  <span className="text-green-400 font-bold">${((subscriptionPrices.gold || 0) * 12).toFixed(0)}</span>
                  <span className="text-gray-500 text-xs">/{t('سنة')}</span>
                </div>
                <div className="text-center p-2 bg-gray-600/30 rounded-lg">
                  <span className="text-gray-300 block">🥈 {t('فضي')}</span>
                  <span className="text-green-400 font-bold">${((subscriptionPrices.silver || 0) * 12).toFixed(0)}</span>
                  <span className="text-gray-500 text-xs">/{t('سنة')}</span>
                </div>
                <div className="text-center p-2 bg-amber-900/30 rounded-lg">
                  <span className="text-amber-400 block">🥉 {t('برونزي')}</span>
                  <span className="text-green-400 font-bold">${((subscriptionPrices.bronze || 0) * 12).toFixed(0)}</span>
                  <span className="text-gray-500 text-xs">/{t('سنة')}</span>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPricesModal(false)} className="border-[#2A3A66]">
              {t('إلغاء')}</Button>
            <Button 
              onClick={saveSubscriptionPrices} 
              disabled={savingPrices}
              className="bg-green-600 hover:bg-green-700"
            >
              {savingPrices ? (
                <>
                  <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                  {t('جاري الحفظ...')}
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 ml-2" />
                  {t('حفظ الأسعار')}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog إضافة خلفية جديدة */}
      <Dialog open={showAddBackground} onOpenChange={setShowAddBackground}>
        <DialogContent className="bg-[#0F1A3A] text-white max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-amber-400" />
              {t('إضافة خلفية جديدة')}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* اختيار طريقة الإضافة */}
            <div className="flex gap-2 p-1 bg-[#1A284E]/50 rounded-lg">
              <button
                onClick={() => setBackgroundUploadMode('url')}
                className={`flex-1 py-2 px-3 rounded-md text-sm transition-all ${
                  backgroundUploadMode === 'url' 
                    ? 'bg-amber-600 text-white' 
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {t('رابط URL')}
              </button>
              <button
                onClick={() => setBackgroundUploadMode('device')}
                className={`flex-1 py-2 px-3 rounded-md text-sm transition-all ${
                  backgroundUploadMode === 'device' 
                    ? 'bg-amber-600 text-white' 
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {t('رفع من الجهاز')}
              </button>
            </div>

            {/* إدخال URL */}
            {backgroundUploadMode === 'url' && (
              <div className="space-y-2">
                <Label className="text-gray-300">{t('رابط الصورة')}</Label>
                <Input
                  value={newBackgroundUrl}
                  onChange={(e) => setNewBackgroundUrl(e.target.value)}
                  placeholder="https://example.com/image.jpg"
                  className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
                />
              </div>
            )}

            {/* رفع من الجهاز */}
            {backgroundUploadMode === 'device' && (
              <div className="space-y-3">
                <Label className="text-gray-300">{t('اختر صورة')}</Label>
                <div 
                  className="border-2 border-dashed border-[#2A3A66] rounded-lg p-6 text-center cursor-pointer hover:border-amber-500 transition-colors"
                  onClick={() => document.getElementById('background-file-input').click()}
                >
                  {backgroundPreviewUrl ? (
                    <div className="space-y-2">
                      <img 
                        src={backgroundPreviewUrl} 
                        alt="معاينة" 
                        className="max-h-32 mx-auto rounded-lg object-cover"
                      />
                      <p className="text-sm text-gray-400">{selectedBackgroundFile?.name}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Upload className="h-10 w-10 text-gray-500 mx-auto" />
                      <p className="text-gray-400">{t('اضغط لاختيار صورة')}</p>
                      <p className="text-xs text-gray-500">{t('PNG, JPG, WEBP, GIF (حتى 5MB)')}</p>
                    </div>
                  )}
                </div>
                <input
                  id="background-file-input"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (file) {
                      setSelectedBackgroundFile(file);
                      setBackgroundPreviewUrl(URL.createObjectURL(file));
                    }
                  }}
                />
                {/* زر قص وتعديل الخلفية */}
                <Button 
                  variant="default" 
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  onClick={() => openImageCropper('background', 16/9, t('قص خلفية صفحة الدخول'))}
                >
                  <Crop className="h-4 w-4 ml-2" />
                  {t('قص وتعديل صورة')}
                </Button>
                <p className="text-xs text-gray-500 text-center">{t('استخدم أداة القص للحصول على أبعاد مثالية للخلفية')}</p>
              </div>
            )}

            {/* عنوان الخلفية */}
            <div className="space-y-2">
              <Label className="text-gray-300">{t('عنوان الخلفية (اختياري)')}</Label>
              <Input
                value={newBackgroundTitle}
                onChange={(e) => setNewBackgroundTitle(e.target.value)}
                placeholder={t('مثال: خلفية المطعم')}
                className="bg-[#1A284E]/50 border-[#2A3A66] text-white"
              />
            </div>

            {/* نوع الحركة */}
            <div className="space-y-2">
              <Label className="text-gray-300">{t('نوع الحركة')}</Label>
              <Select value={newBackgroundAnimation} onValueChange={setNewBackgroundAnimation}>
                <SelectTrigger className="bg-[#1A284E]/50 border-[#2A3A66] text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#0F1A3A] border-[#2A3A66]">
                  <SelectItem value="fade">{t('تلاشي (Fade)')}</SelectItem>
                  <SelectItem value="zoom">{t('تكبير (Zoom)')}</SelectItem>
                  <SelectItem value="kenburns">{t('كين بيرنز (Ken Burns)')}</SelectItem>
                  <SelectItem value="slide">{t('انزلاق (Slide)')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button 
              variant="outline" 
              onClick={() => {
                setShowAddBackground(false);
                setNewBackgroundUrl('');
                setNewBackgroundTitle('');
                setSelectedBackgroundFile(null);
                setBackgroundPreviewUrl('');
              }} 
              className="border-[#2A3A66]"
            >
              {t('إلغاء')}
            </Button>
            <Button 
              onClick={async () => {
                if (backgroundUploadMode === 'url') {
                  await addNewBackground();
                } else if (selectedBackgroundFile) {
                  await uploadBackgroundFromDevice(selectedBackgroundFile);
                  setSelectedBackgroundFile(null);
                  setBackgroundPreviewUrl('');
                } else {
                  toast.error(t('الرجاء اختيار صورة'));
                }
              }}
              disabled={backgroundsLoading || (backgroundUploadMode === 'url' ? !newBackgroundUrl : !selectedBackgroundFile)}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {backgroundsLoading ? (
                <>
                  <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                  {t('جاري الرفع...')}
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 ml-2" />
                  {t('إضافة الخلفية')}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Image Cropper Modal */}
      <ImageCropper
        open={showImageCropper}
        onClose={() => setShowImageCropper(false)}
        onCropComplete={handleCroppedImage}
        aspectRatio={cropperAspectRatio}
        title={cropperTitle}
        circularCrop={false}
        maxWidth={cropperType === 'background' ? 1920 : 512}
        maxHeight={cropperType === 'background' ? 1080 : 512}
        quality={0.9}
      />

      {/* Modal: إعدادات العملات */}
      <Dialog open={showCurrencySettingsModal} onOpenChange={setShowCurrencySettingsModal}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-2">
              <Coins className="h-5 w-5 text-yellow-400" />
              إعدادات تحويل العملات
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {/* العملة المفضلة */}
            <div className="space-y-2">
              <Label className="text-gray-300">{t('العملة المفضلة للعرض')}</Label>
              <Select 
                value={currencySettings.preferred_currency} 
                onValueChange={(value) => setCurrencySettings({...currencySettings, preferred_currency: value})}
              >
                <SelectTrigger className="bg-[#1A284E]/50 border-[#2A3A66]">
                  <SelectValue placeholder={t('اختر العملة')} />
                </SelectTrigger>
                <SelectContent className="bg-[#0F1A3A] border-[#2A3A66]">
                  <SelectItem value="USD">{t('🇺🇸 دولار أمريكي (USD)')}</SelectItem>
                  <SelectItem value="IQD">{t('🇮🇶 دينار عراقي (IQD)')}</SelectItem>
                  <SelectItem value="SAR">{t('🇸🇦 ريال سعودي (SAR)')}</SelectItem>
                  <SelectItem value="AED">{t('🇦🇪 درهم إماراتي (AED)')}</SelectItem>
                  <SelectItem value="EGP">{t('🇪🇬 جنيه مصري (EGP)')}</SelectItem>
                  <SelectItem value="EUR">{t('🇪🇺 يورو (EUR)')}</SelectItem>
                  <SelectItem value="JOD">{t('🇯🇴 دينار أردني (JOD)')}</SelectItem>
                  <SelectItem value="KWD">{t('🇰🇼 دينار كويتي (KWD)')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* نوع أسعار الصرف */}
            <div className="space-y-2">
              <Label className="text-gray-300">{t('مصدر أسعار الصرف')}</Label>
              <div className="flex gap-4">
                <Button
                  type="button"
                  variant={!currencySettings.use_live_rates ? "default" : "outline"}
                  className={`flex-1 ${!currencySettings.use_live_rates ? 'bg-blue-600' : 'border-[#2A3A66]'}`}
                  onClick={() => setCurrencySettings({...currencySettings, use_live_rates: false})}
                >
                  <Banknote className="h-4 w-4 ml-2" />
                  أسعار ثابتة
                </Button>
                <Button
                  type="button"
                  variant={currencySettings.use_live_rates ? "default" : "outline"}
                  className={`flex-1 ${currencySettings.use_live_rates ? 'bg-green-600' : 'border-[#2A3A66]'}`}
                  onClick={() => setCurrencySettings({...currencySettings, use_live_rates: true})}
                >
                  <ArrowUpDown className="h-4 w-4 ml-2" />
                  أسعار حية
                </Button>
              </div>
            </div>

            {/* أسعار الصرف المخصصة (فقط إذا اختار أسعار ثابتة) */}
            {!currencySettings.use_live_rates && (
              <div className="space-y-3 bg-[#1A284E]/30 rounded-lg p-4">
                <Label className="text-gray-300">{t('تعديل أسعار الصرف (مقابل الدولار)')}</Label>
                <p className="text-xs text-gray-500">{t('أدخل كم وحدة من كل عملة تساوي 1 دولار')}</p>
                
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { code: 'IQD', name: 'دينار عراقي', defaultRate: 1460 },
                    { code: 'SAR', name: 'ريال سعودي', defaultRate: 3.75 },
                    { code: 'AED', name: 'درهم إماراتي', defaultRate: 3.67 },
                    { code: 'EGP', name: 'جنيه مصري', defaultRate: 48 },
                  ].map(({ code, name, defaultRate }) => (
                    <div key={code} className="space-y-1">
                      <Label className="text-xs text-gray-400">{name}</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={currencySettings.custom_rates?.[`${code}_USD`] || defaultRate}
                        onChange={(e) => setCurrencySettings({
                          ...currencySettings,
                          custom_rates: {
                            ...currencySettings.custom_rates,
                            [`${code}_USD`]: parseFloat(e.target.value) || defaultRate
                          }
                        })}
                        className="bg-[#1A284E]/50 border-[#2A3A66]"
                        placeholder={defaultRate.toString()}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {currencySettings.use_live_rates && (
              <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
                <p className="text-sm text-green-400 flex items-center gap-2">
                  <Check className="h-4 w-4" />
                  سيتم جلب أسعار الصرف تلقائياً من الإنترنت
                </p>
                <p className="text-xs text-gray-500 mt-1">{t('يتم تحديث الأسعار كل مرة تفتح فيها التقارير')}</p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setShowCurrencySettingsModal(false)} 
              className="border-[#2A3A66]"
            >
              {t('إلغاء')}</Button>
            <Button 
              onClick={saveCurrencySettings}
              disabled={savingCurrencySettings}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {savingCurrencySettings ? (
                <>
                  <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                  جاري الحفظ...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 ml-2" />
                  حفظ الإعدادات
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog لعرض أجهزة عميل معين */}
      <Dialog open={showDevicesModal} onOpenChange={setShowDevicesModal}>
        <DialogContent className="bg-[#0F1A3A] border-[#2A3A66] text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-2">
              <Monitor className="h-5 w-5 text-orange-400" />
              {t('أجهزة العميل')}: {selectedTenantForDevices?.name || selectedTenantForDevices?.name_ar || ''}
            </DialogTitle>
            <DialogDescription className="text-gray-400">
              {t('قائمة الأجهزة المرخصة لهذا العميل')}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {/* معلومات سريعة */}
            <div className="flex items-center justify-between p-4 bg-[#1A284E]/30 rounded-lg">
              <span className="text-gray-400">{t('الأجهزة المستخدمة')}</span>
              <span className="font-bold text-lg">
                <span className={(selectedTenantForDevices?.devices_count || 0) >= (selectedTenantForDevices?.max_devices || 5) ? 'text-red-400' : 'text-green-400'}>
                  {selectedTenantForDevices?.devices_count || 0}
                </span>
                <span className="text-gray-500"> / {selectedTenantForDevices?.max_devices || 5}</span>
              </span>
            </div>
            
            {/* قائمة الأجهزة */}
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {allDevices
                .filter(d => d.tenant_id === selectedTenantForDevices?.id)
                .map((device, idx) => (
                  <div key={idx} className="flex items-center justify-between p-4 bg-[#1A284E]/50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className={`w-3 h-3 rounded-full ${device.is_active ? 'bg-green-500' : 'bg-red-500'}`} />
                      <div>
                        <p className="font-medium">
                          <code className="text-sm bg-[#0F1A3A] px-2 py-1 rounded">
                            {device.device_id?.slice(0, 30)}...
                          </code>
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                          {t('تم التفعيل')}: {device.activated_at ? new Date(device.activated_at).toLocaleDateString('ar-IQ') : '-'}
                        </p>
                      </div>
                    </div>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="text-red-400 hover:text-red-300 hover:bg-red-500/20"
                      onClick={() => {
                        deactivateDevice(device.tenant_id, device.device_id);
                        // إغلاق Modal إذا لم يتبق أجهزة
                        const remainingDevices = allDevices.filter(
                          d => d.tenant_id === selectedTenantForDevices?.id && d.device_id !== device.device_id
                        );
                        if (remainingDevices.length === 0) {
                          setShowDevicesModal(false);
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4 ml-2" />
                      {t('إلغاء')}
                    </Button>
                  </div>
                ))
              }
              
              {allDevices.filter(d => d.tenant_id === selectedTenantForDevices?.id).length === 0 && (
                <p className="text-center text-gray-400 py-8">{t('لا توجد أجهزة مرخصة')}</p>
              )}
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDevicesModal(false)} className="border-[#2A3A66]">
              {t('إغلاق')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Helper function for TenantCard - moved outside component
// Note: This is handled inline in the tabs above
