import importlib

import pytest


def _load_app_module(monkeypatch, tmp_path):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{(tmp_path / 'wa_preflight.db').as_posix()}")
    monkeypatch.setenv("EMAIL_MODE", "console")
    monkeypatch.setenv("WHATSAPP_MODE", "kapso")
    monkeypatch.setenv("WHATSAPP_USE_TEMPLATES", "1")
    monkeypatch.setenv("KAPSO_API_KEY", "test-key")
    monkeypatch.setenv("KAPSO_PHONE_NUMBER_ID", "1116659434858231")
    monkeypatch.setenv("KAPSO_TEMPLATE_PARTICIPANT_NAME", "amigo_invisible_confirmacion")
    monkeypatch.setenv("KAPSO_TEMPLATE_ADMIN_NAME", "amigo_invisible_resultados")
    monkeypatch.setenv("KAPSO_TEMPLATE_PARTICIPANT_LANGUAGE", "es_AR")
    monkeypatch.setenv("KAPSO_TEMPLATE_ADMIN_LANGUAGE", "es_AR")
    monkeypatch.setenv("KAPSO_TEMPLATE_PARTICIPANT_BODY_ORDER", "giver_name,receiver_name,budget,deadline,note,admin_name")
    monkeypatch.setenv("KAPSO_TEMPLATE_ADMIN_BODY_ORDER", "code")
    monkeypatch.setenv("KAPSO_TEMPLATE_ADMIN_BUTTON_INDEX", "0")
    monkeypatch.setenv("KAPSO_TEMPLATE_ADMIN_BUTTON_VALUE_SOURCE", "code")

    module = importlib.import_module("app")
    module = importlib.reload(module)
    module._schema_initialized = False
    return module


def _sample_draw_payload():
    participants = [
        {"id": 1, "name": "Admin", "email": "+5493518000001", "is_admin": True},
        {"id": 2, "name": "Ana", "email": "+5493518000002", "is_admin": False},
        {"id": 3, "name": "Beto", "email": "+5493518000003", "is_admin": False},
    ]
    assignments = {
        "+5493518000001": "+5493518000002",
        "+5493518000002": "+5493518000003",
        "+5493518000003": "+5493518000001",
    }
    meta = {"budget": "$200", "deadline": "24 de diciembre de 2026", "note": "Entregamos en la cena", "code": "ABC12345"}
    return participants, assignments, meta


def test_whatsapp_templates_send_participants_first_and_admin_last(monkeypatch, tmp_path):
    app_module = _load_app_module(monkeypatch, tmp_path)
    participants, assignments, meta = _sample_draw_payload()

    calls = []

    def fake_kapso_send_template(**kwargs):
        calls.append(kwargs)
        return {"ok": True}

    monkeypatch.setattr(app_module, "kapso_send_template", fake_kapso_send_template)

    result = app_module.dispatch_whatsapp_messages(
        participants=participants,
        assignments=assignments,
        meta=meta,
        exclusions=[],
        mode_override="kapso",
        admin_link="https://sorty.com.ar/sorteo/ABC12345",
    )

    assert result["participant_sent"] == 3
    assert result["participant_error"] == 0
    assert result["admin_sent"] is True
    assert len(calls) == 4
    assert [c["template_name"] for c in calls[:3]] == ["amigo_invisible_confirmacion"] * 3
    assert calls[3]["template_name"] == "amigo_invisible_resultados"
    assert calls[3]["to_contact"] == "+5493518000001"


def test_whatsapp_templates_skip_admin_when_all_participants_fail(monkeypatch, tmp_path):
    app_module = _load_app_module(monkeypatch, tmp_path)
    participants, assignments, meta = _sample_draw_payload()

    calls = []

    def fake_kapso_send_template(**kwargs):
        calls.append(kwargs)
        raise app_module.AppError("Error 132018", code="KAPSO_132018", hint="param", source="kapso")

    monkeypatch.setattr(app_module, "kapso_send_template", fake_kapso_send_template)

    with pytest.raises(app_module.AppError) as raised:
        app_module.dispatch_whatsapp_messages(
            participants=participants,
            assignments=assignments,
            meta=meta,
            exclusions=[],
            mode_override="kapso",
            admin_link="https://sorty.com.ar/sorteo/ABC12345",
        )

    assert "KAPSO_132018" == raised.value.code
    assert all(c["template_name"] == "amigo_invisible_confirmacion" for c in calls)
    assert len(calls) == 3  # Admin was NEVER called


def test_whatsapp_templates_sanitize_newlines_tabs_and_consecutive_spaces(monkeypatch, tmp_path):
    app_module = _load_app_module(monkeypatch, tmp_path)
    participants, assignments, meta = _sample_draw_payload()
    meta["note"] = "Navidad en la casa del Osito 🎅🏽🎄\nAmigo invisible\t\tpara     todos."

    calls = []

    def fake_kapso_send_template(**kwargs):
        calls.append(kwargs)
        return {"ok": True}

    monkeypatch.setattr(app_module, "kapso_send_template", fake_kapso_send_template)

    app_module.dispatch_whatsapp_messages(
        participants=participants,
        assignments=assignments,
        meta=meta,
        exclusions=[],
        mode_override="kapso",
        admin_link="https://sorty.com.ar/sorteo/ABC12345",
    )

    note_param = calls[0]["body_parameters"][4]
    assert "\n" not in note_param
    assert "\t" not in note_param
    assert "  " not in note_param
    assert note_param == "Navidad en la casa del Osito 🎅🏽🎄 Amigo invisible para todos."


def test_whatsapp_templates_partial_failure_continues_and_sends_admin(monkeypatch, tmp_path):
    app_module = _load_app_module(monkeypatch, tmp_path)
    participants, assignments, meta = _sample_draw_payload()

    calls = []

    def fake_kapso_send_template(**kwargs):
        calls.append(kwargs)
        if kwargs["template_name"] == "amigo_invisible_confirmacion" and kwargs["to_contact"] == "+5493518000002":
            raise app_module.AppError("Numero no disponible", code="KAPSO_131026", source="kapso")
        return {"ok": True}

    monkeypatch.setattr(app_module, "kapso_send_template", fake_kapso_send_template)

    result = app_module.dispatch_whatsapp_messages(
        participants=participants,
        assignments=assignments,
        meta=meta,
        exclusions=[],
        mode_override="kapso",
        admin_link="https://sorty.com.ar/sorteo/ABC12345",
    )

    assert result["participant_sent"] == 2
    assert result["participant_error"] == 1
    assert result["admin_sent"] is True
    assert len(result["errors"]) == 1
    assert result["errors"][0]["contact"] == "+5493518000002"
    assert calls[-1]["template_name"] == "amigo_invisible_resultados"


def test_whatsapp_templates_preflight_rejects_invalid_body_order(monkeypatch, tmp_path):
    app_module = _load_app_module(monkeypatch, tmp_path)
    participants, assignments, meta = _sample_draw_payload()
    monkeypatch.setenv("KAPSO_TEMPLATE_PARTICIPANT_BODY_ORDER", "giver_name,clave_invalida")

    calls = []

    def fake_kapso_send_template(**kwargs):
        calls.append(kwargs)
        return {"ok": True}

    monkeypatch.setattr(app_module, "kapso_send_template", fake_kapso_send_template)

    with pytest.raises(app_module.AppError) as raised:
        app_module.dispatch_whatsapp_messages(
            participants=participants,
            assignments=assignments,
            meta=meta,
            exclusions=[],
            mode_override="kapso",
            admin_link="https://sorty.com.ar/sorteo/ABC12345",
        )

    assert "KAPSO_TEMPLATE_PARTICIPANT_BODY_ORDER" in raised.value.message
    assert len(calls) == 0
