import importlib
import os
import sqlite3
from pathlib import Path

from sqlalchemy import inspect as sa_inspect
from sqlalchemy import text as sa_text


def _sqlite_uri(path: Path) -> str:
    return f"sqlite:///{path.as_posix()}"


def _load_app_module(db_uri: str):
    os.environ["DATABASE_URL"] = db_uri
    os.environ["EMAIL_MODE"] = "console"
    os.environ["WHATSAPP_MODE"] = "console"
    module = importlib.import_module("app")
    module = importlib.reload(module)
    module._schema_initialized = False
    return module


def _create_legacy_sorteo_table(path: Path) -> None:
    conn = sqlite3.connect(path)
    try:
        conn.execute(
            """
            CREATE TABLE sorteo (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              public_id TEXT NOT NULL,
              code TEXT NOT NULL,
              nombre VARCHAR(255) NOT NULL,
              email_admin VARCHAR(320) NOT NULL,
              estado VARCHAR(20) NOT NULL DEFAULT 'borrador',
              fecha_creacion DATETIME NOT NULL,
              fecha_expiracion DATETIME NOT NULL
            )
            """
        )
        conn.execute(
            """
            INSERT INTO sorteo
              (public_id, code, nombre, email_admin, estado, fecha_creacion, fecha_expiracion)
            VALUES
              ('legacy-id-1', 'LEGACY01', 'Sorteo legacy', 'legacy@example.com', 'finalizado', '2026-01-01', '2026-01-08')
            """
        )
        conn.commit()
    finally:
        conn.close()


def test_schema_migration_adds_admin_contact_from_legacy_column(tmp_path):
    db_path = tmp_path / "legacy_schema.db"
    _create_legacy_sorteo_table(db_path)
    app_module = _load_app_module(_sqlite_uri(db_path))

    with app_module.app.app_context():
        app_module.ensure_database_schema()
        columns = {col["name"] for col in sa_inspect(app_module.db.engine).get_columns("sorteo")}
        assert "admin_contact" in columns
        migrated_value = app_module.db.session.execute(
            sa_text("SELECT admin_contact FROM sorteo WHERE code = 'LEGACY01'")
        ).scalar_one()
        assert migrated_value == "legacy@example.com"


def test_complex_email_flow_create_get_update_and_resend(tmp_path):
    db_path = tmp_path / "complex_email.db"
    app_module = _load_app_module(_sqlite_uri(db_path))
    client = app_module.app.test_client()

    payload = {
        "channel": "email",
        "mode": "console",
        "send": False,
        "participants": [
            {"name": "Admin", "email": "admin@example.com", "is_admin": True},
            {"name": "Ana", "email": "ana@example.com", "is_admin": False},
            {"name": "Beto", "email": "beto@example.com", "is_admin": False},
        ],
        "exclusions": [{"from": "ana@example.com", "to": "admin@example.com"}],
        "meta": {"budget": "$200", "deadline": "24/12", "note": "Traer envuelto"},
    }

    create_res = client.post("/api/sorteo", json=payload)
    assert create_res.status_code == 200
    create_data = create_res.get_json()
    assert create_data["ok"] is True
    draw_code = create_data["draw_code"]
    assert draw_code

    draw_res = client.get(f"/api/sorteo/{draw_code}")
    assert draw_res.status_code == 200
    draw_data = draw_res.get_json()["draw"]
    assert draw_data["channel"] == "email"
    assert len(draw_data["participants"]) == 3
    assert len(draw_data["assignments"]) == 3

    target = next(item for item in draw_data["participants"] if item["email"] == "ana@example.com")
    update_res = client.patch(
        f"/api/sorteo/{draw_code}/participant/{target['id']}/contact",
        json={"contact": "ana+new@example.com", "notify_previous": False},
    )
    assert update_res.status_code == 200
    update_data = update_res.get_json()
    assert update_data["ok"] is True
    assert update_data["participant"]["email"] == "ana+new@example.com"

    resend_res = client.post(f"/api/sorteo/{draw_code}/resend", json={"mode": "console"})
    assert resend_res.status_code == 200
    resend_data = resend_res.get_json()
    assert resend_data["ok"] is True
    assert resend_data["channel"] == "email"
    assert "Correos" in resend_data["message"]


def test_complex_whatsapp_flow_with_validation_and_resend(tmp_path):
    db_path = tmp_path / "complex_whatsapp.db"
    app_module = _load_app_module(_sqlite_uri(db_path))
    client = app_module.app.test_client()

    payload = {
        "channel": "whatsapp",
        "mode": "console",
        "send": False,
        "participants": [
            {"name": "Admin W", "email": "+5493511111111", "is_admin": True},
            {"name": "Ana W", "email": "+5493512222222", "is_admin": False},
            {"name": "Beto W", "email": "+5493513333333", "is_admin": False},
        ],
        "exclusions": [{"from": "+5493512222222", "to": "+5493511111111"}],
        "meta": {"budget": "$500", "deadline": "10/01", "note": "Sin contar a nadie"},
    }

    create_res = client.post("/api/sorteo", json=payload)
    assert create_res.status_code == 200
    create_data = create_res.get_json()
    draw_code = create_data["draw_code"]
    assert draw_code

    draw_res = client.get(f"/api/sorteo/{draw_code}")
    assert draw_res.status_code == 200
    draw_data = draw_res.get_json()["draw"]
    assert draw_data["channel"] == "whatsapp"
    assert len(draw_data["participants"]) == 3
    assert len(draw_data["assignments"]) == 3

    target = next(item for item in draw_data["participants"] if item["email"] == "+5493512222222")
    invalid_update = client.patch(
        f"/api/sorteo/{draw_code}/participant/{target['id']}/contact",
        json={"contact": "ana@example.com"},
    )
    assert invalid_update.status_code == 400

    valid_update = client.patch(
        f"/api/sorteo/{draw_code}/participant/{target['id']}/contact",
        json={"contact": "+5493514444444"},
    )
    assert valid_update.status_code == 200
    valid_data = valid_update.get_json()
    assert valid_data["ok"] is True
    assert valid_data["participant"]["email"] == "+5493514444444"

    resend_res = client.post(f"/api/sorteo/{draw_code}/resend", json={"mode": "console"})
    assert resend_res.status_code == 200
    resend_data = resend_res.get_json()
    assert resend_data["ok"] is True
    assert resend_data["channel"] == "whatsapp"
    assert "WhatsApp" in resend_data["message"]

    # Individual WhatsApp resend works now too.
    single_res = client.post(
        f"/api/sorteo/{draw_code}/participant/{target['id']}/resend",
        json={"mode": "console"},
    )
    assert single_res.status_code == 200
    single_data = single_res.get_json()
    assert single_data["ok"] is True
    assert single_data["delivery_status"]["participant_total"] == 1


def test_meta_persistence_calendar_date_and_optional_note(tmp_path):
    db_path = tmp_path / "meta_persist.db"
    app_module = _load_app_module(_sqlite_uri(db_path))
    client = app_module.app.test_client()

    payload = {
        "channel": "whatsapp",
        "mode": "console",
        "send": True,
        "participants": [
            {"name": "Admin", "email": "+543518074317", "is_admin": True},
            {"name": "Ana", "email": "+543515149684", "is_admin": False},
            {"name": "Beto", "email": "+543513265419", "is_admin": False},
        ],
        "exclusions": [
            {"from": "+543515149684", "to": "+543518074317"},
            {"from": "+543515149684", "to": "+543518074317"},  # duplicate ignored cleanly
        ],
        "meta": {"budget": "30.000–40.000", "deadline": "2027-01-10", "note": ""},
    }
    res = client.post("/api/sorteo", json=payload)
    assert res.status_code == 200
    data = res.get_json()
    assert data["ok"] is True
    assert "assignment" not in data  # secret assignments not leaked on send=True

    draw = client.get(f"/api/sorteo/{data['draw_code']}").get_json()["draw"]
    assert draw["budget"] == "30.000–40.000"
    assert draw["deadline"] == "10 de enero de 2027"
    assert draw["note"] == ""
    # Normalized AR mobile numbers (+549...)
    assert draw["admin_contact"] == "+5493518074317"


def test_argentina_duplicate_and_max_participants_and_invalid_date(tmp_path):
    db_path = tmp_path / "validation.db"
    app_module = _load_app_module(_sqlite_uri(db_path))
    client = app_module.app.test_client()

    # Duplicate AR number (+54 vs +549)
    dup_res = client.post(
        "/api/sorteo",
        json={
            "channel": "whatsapp",
            "mode": "console",
            "send": False,
            "participants": [
                {"name": "Uno", "email": "+543518074317", "is_admin": True},
                {"name": "Dos", "email": "+5493518074317", "is_admin": False},
                {"name": "Tres", "email": "+543515149684", "is_admin": False},
            ],
            "meta": {},
        },
    )
    assert dup_res.status_code == 400
    assert "duplicado" in dup_res.get_json()["error"].lower()

    # Past date rejected
    past_res = client.post(
        "/api/sorteo",
        json={
            "channel": "email",
            "mode": "console",
            "send": False,
            "participants": [
                {"name": "Uno", "email": "uno@example.com", "is_admin": True},
                {"name": "Dos", "email": "dos@example.com", "is_admin": False},
                {"name": "Tres", "email": "tres@example.com", "is_admin": False},
            ],
            "meta": {"deadline": "2020-01-01"},
        },
    )
    assert past_res.status_code == 400

    # Max 20 participants enforced
    too_many = [
        {"name": f"P{i}", "email": f"p{i}@example.com", "is_admin": i == 0}
        for i in range(21)
    ]
    max_res = client.post(
        "/api/sorteo",
        json={"channel": "email", "mode": "console", "send": False, "participants": too_many, "meta": {}},
    )
    assert max_res.status_code == 400
    assert "20" in max_res.get_json()["error"]


def test_total_whatsapp_failure_cleans_up_orphan_draw(monkeypatch, tmp_path):
    db_path = tmp_path / "orphan_cleanup.db"
    monkeypatch.setenv("KAPSO_API_KEY", "test-key")
    monkeypatch.setenv("WHATSAPP_USE_TEMPLATES", "1")
    app_module = _load_app_module(_sqlite_uri(db_path))

    def always_fail(**kwargs):
        raise app_module.AppError("Kapso down", code="KAPSO_500", source="kapso")

    monkeypatch.setattr(app_module, "kapso_send_template", always_fail)
    client = app_module.app.test_client()

    res = client.post(
        "/api/sorteo",
        json={
            "channel": "whatsapp",
            "mode": "kapso",
            "send": True,
            "participants": [
                {"name": "Admin", "email": "+5493518000001", "is_admin": True},
                {"name": "Ana", "email": "+5493518000002", "is_admin": False},
                {"name": "Beto", "email": "+5493518000003", "is_admin": False},
            ],
            "meta": {"note": "Hola\nMundo"},
        },
    )
    assert res.status_code == 400
    with app_module.app.app_context():
        assert app_module.Sorteo.query.count() == 0


def test_large_draw_resend_cooldown(tmp_path):
    db_path = tmp_path / "cooldown.db"
    app_module = _load_app_module(_sqlite_uri(db_path))
    client = app_module.app.test_client()

    participants = [
        {"name": f"P{i}", "email": f"p{i}@example.com", "is_admin": i == 0}
        for i in range(11)
    ]
    create_res = client.post(
        "/api/sorteo",
        json={"channel": "email", "mode": "console", "send": False, "participants": participants, "meta": {}},
    )
    assert create_res.status_code == 200
    code = create_res.get_json()["draw_code"]

    first_resend = client.post(f"/api/sorteo/{code}/resend", json={"mode": "console"})
    assert first_resend.status_code == 200

    second_resend = client.post(f"/api/sorteo/{code}/resend", json={"mode": "console"})
    assert second_resend.status_code == 429
    assert second_resend.get_json()["error_code"] == "RESEND_COOLDOWN"


def test_pages_seo_admin_panel_and_production_hardening(monkeypatch, tmp_path):
    db_path = tmp_path / "pages_seo.db"
    app_module = _load_app_module(_sqlite_uri(db_path))
    client = app_module.app.test_client()

    # Landing SEO + WhatsApp + No ads + FAQPage + Spanish anchors + hreflang + OG image
    landing_res = client.get("/")
    assert landing_res.status_code == 200
    landing_html = landing_res.get_data(as_text=True)
    assert "WhatsApp" in landing_html
    assert "sin publicidad" in landing_html.lower()
    assert '"@type": "FAQPage"' in landing_html
    assert "#como-funciona" in landing_html
    assert "#how" not in landing_html
    assert 'hreflang="en"' in landing_html
    assert "/static/og-sorty.png" in landing_html

    # Dedicated SEO pages: /amigo-invisible-whatsapp, /preguntas, /en, /en/app
    wa_page = client.get("/amigo-invisible-whatsapp")
    assert wa_page.status_code == 200
    assert "/app?channel=whatsapp" in wa_page.get_data(as_text=True)

    faq_page = client.get("/preguntas")
    assert faq_page.status_code == 200
    assert '"@type": "FAQPage"' in faq_page.get_data(as_text=True)
    assert client.get("/faq").status_code == 200

    en_page = client.get("/en")
    assert en_page.status_code == 200
    en_html = en_page.get_data(as_text=True)
    assert '<html lang="en">' in en_html
    assert 'hreflang="es"' in en_html

    # /app?channel=whatsapp pre-selects WhatsApp; /en/app sets English
    app_wa = client.get("/app?channel=whatsapp")
    assert app_wa.status_code == 200
    assert 'window.initialChannel = "whatsapp"' in app_wa.get_data(as_text=True)

    en_app = client.get("/en/app")
    assert en_app.status_code == 200
    assert 'window.initialLang = "en"' in en_app.get_data(as_text=True)

    # /app calendar + mutual exclusions + no Beta label
    app_res = client.get("/app")
    assert app_res.status_code == 200
    app_html = app_res.get_data(as_text=True)
    assert 'type="date" id="deadline"' in app_html
    assert "WhatsApp (Beta)" not in app_html
    assert "ex-mutual" in app_html

    # Sitemap static lastmod + all SEO pages + hreflang alternates
    sitemap_res = client.get("/sitemap.xml")
    assert sitemap_res.status_code == 200
    sitemap_xml = sitemap_res.get_data(as_text=True)
    assert f"<lastmod>{app_module.SITE_LASTMOD}</lastmod>" in sitemap_xml
    assert "/amigo-invisible-whatsapp</loc>" in sitemap_xml
    assert "/preguntas</loc>" in sitemap_xml
    assert "/en</loc>" in sitemap_xml
    assert 'hreflang="en"' in sitemap_xml

    # Create WhatsApp draw and check /sorteo/<code> admin panel
    create_res = client.post(
        "/api/sorteo",
        json={
            "channel": "whatsapp",
            "mode": "console",
            "send": True,
            "participants": [
                {"name": "Admin", "email": "+543518074317", "is_admin": True},
                {"name": "Ana", "email": "+543515149684", "is_admin": False},
                {"name": "Beto", "email": "+543513265419", "is_admin": False},
            ],
            "meta": {"budget": "30.000", "deadline": "2027-01-10", "note": "Cena"},
        },
    )
    code = create_res.get_json()["draw_code"]
    sorteo_res = client.get(f"/sorteo/{code}")
    assert sorteo_res.status_code == 200
    sorteo_html = sorteo_res.get_data(as_text=True)
    assert "Revelar asignaciones" in sorteo_html
    assert "Solo para el Administrador" in sorteo_html
    assert "resend-single" in sorteo_html
    assert "Notificar correo anterior" not in sorteo_html
    assert "30.000" in sorteo_html

    # Preview endpoints disabled in production
    assert client.get("/preview/email/participant").status_code == 200
    monkeypatch.setenv("VERCEL_ENV", "production")
    assert client.get("/preview/email/participant").status_code == 404
    assert client.get("/preview/email/admin").status_code == 404


