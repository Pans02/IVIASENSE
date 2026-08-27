from fastapi.testclient import TestClient

from codigo.api.principal import app

cliente = TestClient(app)


def test_estado_responde_ok():
    respuesta = cliente.get("/estado")
    assert respuesta.status_code == 200
    cuerpo = respuesta.json()
    assert cuerpo["servicio"] == "analisis"
    assert cuerpo["estado"] == "ok"
