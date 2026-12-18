# iter337: tenant edit (super admin) -> owner login, user edit password, phone normalization, login errors
import os, uuid, time
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
API = f"{BASE_URL}/api"
SA = {"email": "owner@maestroegp.com", "password": "owner123", "secret_key": "271018"}
RUN = uuid.uuid4().hex[:6]


def _login(email, pw, secret=None):
    body = {"email": email, "password": pw}
    if secret:
        body["secret_key"] = secret
    return requests.post(f"{API}/auth/login", json=body, timeout=30)


@pytest.fixture(scope="module")
def sa_headers():
    r = requests.post(f"{API}/super-admin/login", json=SA, timeout=30)
    if r.status_code != 200 or "token" not in r.json():
        pytest.skip(f"super admin login failed {r.status_code} {r.text[:200]}")
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture(scope="module")
def tenant(sa_headers):
    email = f"test_iter337_{RUN}@example.com"
    r = requests.post(f"{API}/super-admin/tenants", headers=sa_headers, json={
        "name": f"TEST_Iter337 {RUN}", "slug": f"test-iter337-{RUN}", "owner_name": "TEST_Owner",
        "owner_email": email, "owner_phone": "07701234567", "owner_password": "Start1234",
        "subscription_type": "trial", "account_tier": "trial"}, timeout=60)
    assert r.status_code in (200, 201), r.text
    d = r.json()
    tid = d.get("id") or (d.get("tenant") or {}).get("id") or d.get("tenant_id")
    assert tid, d
    yield {"id": tid, "email": email}
    requests.delete(f"{API}/super-admin/tenants/{tid}?permanent=true", headers=sa_headers, timeout=60)


class TestTenantEdit:
    def test_initial_owner_login(self, tenant):
        r = _login(tenant["email"], "Start1234")
        assert r.status_code == 200, r.text
        assert "token" in r.json()

    def test_edit_tenant_name_password_phone(self, sa_headers, tenant):
        r = requests.put(f"{API}/super-admin/tenants/{tenant['id']}", headers=sa_headers, json={
            "name": f"Latin Burger {RUN}", "owner_name": "TEST_Owner2", "owner_phone": "+9647823388333",
            "owner_password": "NewPass5678"}, timeout=60)
        assert r.status_code == 200, r.text
        g = requests.get(f"{API}/super-admin/tenants/{tenant['id']}", headers=sa_headers, timeout=30)
        assert g.status_code == 200
        t = g.json().get("tenant", g.json())
        assert t.get("name") == f"Latin Burger {RUN}"
        assert t.get("slug") == f"latin-burger-{RUN}"
        assert t.get("owner_phone") == "+9647823388333"

    def test_new_password_upper_spaces(self, tenant):
        r = _login(f"  {tenant['email'].upper()}  ", "NewPass5678")
        assert r.status_code == 200, r.text
        assert r.json()["user"]["full_name"] == "TEST_Owner2"

    def test_old_password_rejected(self, tenant):
        r = _login(tenant["email"], "Start1234")
        assert r.status_code == 401
        assert r.json().get("detail")

    def test_local_phone_backend_normalized(self, sa_headers, tenant):
        r = requests.put(f"{API}/super-admin/tenants/{tenant['id']}", headers=sa_headers,
                         json={"owner_phone": "07823388333"}, timeout=60)
        assert r.status_code == 200
        g = requests.get(f"{API}/super-admin/tenants/{tenant['id']}", headers=sa_headers, timeout=30)
        t = g.json().get("tenant", g.json())
        assert t.get("owner_phone") == "+9647823388333"


class TestUserEdit:
    def test_user_create_edit_password_cycle(self, tenant):
        r = _login(tenant["email"], "NewPass5678")
        if r.status_code != 200:
            pytest.skip("owner login failed")
        h = {"Authorization": f"Bearer {r.json()['token']}"}
        uemail = f"test_u337_{RUN}@example.com"
        c = requests.post(f"{API}/users", headers=h, json={
            "username": f"test_u337_{RUN}", "email": uemail.upper(), "full_name": "TEST_User",
            "password": "UserPass111", "role": "cashier", "phone": "07809998877"}, timeout=30)
        assert c.status_code in (200, 201), c.text
        uid = c.json().get("id") or (c.json().get("user") or {}).get("id")
        assert uid
        assert _login(uemail, "UserPass111").status_code == 200
        prev = "UserPass111"
        for i in range(3):
            npw = f"UserPw{i}x{RUN}"
            u = requests.put(f"{API}/users/{uid}", headers=h, json={"full_name": f"TEST_User{i}", "password": npw}, timeout=30)
            assert u.status_code == 200, u.text
            assert _login(uemail, npw).status_code == 200, f"new pw failed at {i}"
            assert _login(uemail, prev).status_code == 401, f"old pw still works at {i}"
            prev = npw
        users = requests.get(f"{API}/users", headers=h, timeout=30).json()
        me = [x for x in users if x.get("id") == uid][0]
        assert me["phone"] == "+9647809998877"
        assert me["email"] == uemail
        requests.delete(f"{API}/users/{uid}", headers=h, timeout=30)


class TestRegression:
    def test_admin_login(self):
        r = _login("admin@maestroegp.com", "admin123")
        assert r.status_code == 200, r.text

    def test_wrong_password_arabic(self):
        r = _login("admin@maestroegp.com", "wrong_pw_x")
        assert r.status_code == 401
        assert "غير صحيحة" in r.json().get("detail", "")

    def test_super_admin_via_auth_login(self):
        r = _login("owner@maestroegp.com", "owner123", "271018")
        assert r.status_code == 200, r.text
