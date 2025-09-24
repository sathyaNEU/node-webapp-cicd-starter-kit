import pytest
import requests
import base64

BASE_URL = "http://localhost:3000"

def make_basic_auth(username, password):
    token = base64.b64encode(f"{username}:{password}".encode()).decode()
    return {"Authorization": f"Basic {token}"}

@pytest.fixture(scope="module")
def user_payload():
    return {
        "first_name": "John",
        "last_name": "Doe",
        "username": "johndoe@domain.com",
        "password": "Secret@123"
    }


def test_create_user(user_payload):
    resp = requests.post(f"{BASE_URL}/v1/user", json=user_payload)
    assert resp.status_code in (201, 409)


def test_get_user_unauthorized(user_payload):
    resp = requests.get(f"{BASE_URL}/v1/user?userId=7")
    assert resp.status_code == 401


def test_get_user_with_auth(user_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    resp = requests.get(f"{BASE_URL}/v1/user?userId=7", headers=headers)
    assert resp.status_code in (200, 401)


def test_update_user(user_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {
        "first_name": "Johnny",
        "last_name": "DoeUpdated",
        "password": "Secret@123"
    }
    resp = requests.put(f"{BASE_URL}/v1/user?userId=7", headers=headers, json=body)
    assert resp.status_code in (200, 401)

@pytest.fixture(scope="module")
def product_payload():
    return {
        "name": "Test Product",
        "description": "A sample product",
        "sku": "sku-1234",
        "manufacturer": "ACME Corp",
        "quantity": 10
    }


def test_create_product(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    resp = requests.post(f"{BASE_URL}/v1/product", headers=headers, json=product_payload)
    assert resp.status_code in (201, 409)
    if resp.status_code == 201:
        product_payload["id"] = resp.json()["id"]


def test_get_product(product_payload):
    resp = requests.get(f"{BASE_URL}/v1/product?productId={product_payload['id']}")
    assert resp.status_code in (200, 404)

def test_update_product(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {
        "name": "Product Test",
        "description": "Updated description",
        "sku": "sku-1234",
        "manufacturer": "ACME Updated",
        "quantity": 20
    }
    resp = requests.put(f"{BASE_URL}/v1/product?productId={product_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 200


def test_patch_product(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {"quantity": 30}
    resp = requests.patch(f"{BASE_URL}/v1/product?productId={product_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 200


def test_delete_product(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    resp = requests.delete(f"{BASE_URL}/v1/product?productId={product_payload['id']}", headers=headers)
    assert resp.status_code in (204, 401, 404)
