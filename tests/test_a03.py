import pytest
import copy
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

def test_create_new_user(user_payload):
    resp = requests.post(f"{BASE_URL}/v1/user", json=user_payload)
    data = resp.json()
    is_all_keys_present = set(data.keys()) == {'id', 'first_name', 'last_name', 'username', 'account_created', 'account_updated'}
    if is_all_keys_present:
        user_payload['id'] = data['id']
    assert resp.status_code == 201 and is_all_keys_present
    
def test_user_conflict(user_payload):
    clone_user_payload = copy.deepcopy(user_payload)
    clone_user_payload.pop("id", None)
    resp = requests.post(f"{BASE_URL}/v1/user", json=clone_user_payload)
    assert resp.status_code == 409

def test_get_user_without_basic_auth(user_payload):
    resp = requests.get(f"{BASE_URL}/v1/user?userId={user_payload['id']}")
    assert resp.status_code == 401

def test_get_user_with_wrong_cred(user_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"]*2)
    resp = requests.get(f"{BASE_URL}/v1/user?userId={user_payload['id']}", headers=headers)
    assert resp.status_code == 401

def test_get_user_with_auth(user_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    resp = requests.get(f"{BASE_URL}/v1/user?userId={user_payload['id']}", headers=headers)
    assert resp.status_code == 200


def test_update_user_with_wrong_cred(user_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"]*2)
    body = {
        "first_name": "Johnny",
        "last_name": "Doe",
        "password": "Secret@123"
    }
    resp = requests.put(f"{BASE_URL}/v1/user?userId={user_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 401
    
def test_update_invalid_user(user_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {
        "first_name": "Johnny",
        "last_name": "Doe",
        "password": "Secret@123"
    }
    resp = requests.put(f"{BASE_URL}/v1/user?userId={user_payload['id']+1}", headers=headers, json=body)
    assert resp.status_code == 401
    
def test_update_user_with_partial_payload(user_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {
        "first_name": "Johnny",
        "password": "Secret@123"
    }
    resp = requests.put(f"{BASE_URL}/v1/user?userId={user_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 400
    
def test_update_user(user_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {
        "first_name": "Johnny",
        "last_name": "Doe",
        "password": "Secret@123"
    }
    resp = requests.put(f"{BASE_URL}/v1/user?userId={user_payload['id']}", headers=headers, json=body)
    data = resp.json()
    is_all_keys_present = set(data.keys()) == {'id', 'first_name', 'last_name', 'username', 'account_created', 'account_updated'}
    if is_all_keys_present:
        user_payload['id'] = data['id']
        user_payload['first_name'] = data['first_name']
        user_payload['last_name'] = data['last_name']
    assert resp.status_code == 200

@pytest.fixture(scope="module")
def product_payload():
    return {
        "name": "Test Product",
        "description": "A sample product",
        "sku": "sku-1234",
        "manufacturer": "ACME Corp",
        "quantity": 10
    }
        
def test_create_product_without_basic_auth(user_payload, product_payload):
    resp = requests.post(f"{BASE_URL}/v1/product", json=product_payload)
    assert resp.status_code == 401
        
def test_create_product(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    resp = requests.post(f"{BASE_URL}/v1/product", headers=headers, json=product_payload)
    data = resp.json()
    is_all_keys_present = set(data.keys()) == {'id', 'name', 'description', 'sku', 'manufacturer', 'quantity', 
                                               'date_added', 'date_last_updated', 'owner_user_id'}
    if is_all_keys_present:
        product_payload['id'] = data['id']
    assert resp.status_code == 201 and is_all_keys_present
    
def test_create_product_with_partial_payload(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    clone_product_payload = copy.deepcopy(product_payload)
    clone_product_payload.pop("id", None)
    clone_product_payload.pop("sku")
    resp = requests.post(f"{BASE_URL}/v1/product", headers=headers, json=clone_product_payload)
    assert resp.status_code == 400

def test_create_product_invalid_data_type(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    clone_product_payload = copy.deepcopy(product_payload)
    clone_product_payload.pop("id", None)
    clone_product_payload["sku"]="sku-12345"
    clone_product_payload["quantity"]="20"
    clone_product_payload["name"]="^_^"
    resp = requests.post(f"{BASE_URL}/v1/product", headers=headers, json=clone_product_payload)
    assert resp.status_code == 400

def test_get_product(product_payload):
    resp = requests.get(f"{BASE_URL}/v1/product?productId={product_payload['id']}")
    assert resp.status_code == 200
    
def test_product_not_found(product_payload):
    resp = requests.get(f"{BASE_URL}/v1/product?productId={product_payload['id']*2}")
    assert resp.status_code == 404

def test_put_product_with_partial_payload(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {
        "description": "Updated description",
        "sku": "sku-1234",
        "manufacturer": "manu-1234",
        "quantity": 20
    }
    resp = requests.put(f"{BASE_URL}/v1/product?productId={product_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 400
    
def test_put_product_with_wrong_cred(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"]*2)
    body = {
        "name": "Updated Product",
        "description": "Updated description",
        "sku": "sku-1234",
        "manufacturer": "manu-1234",
        "quantity": 20
    }
    resp = requests.put(f"{BASE_URL}/v1/product?productId={product_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 401
    
def test_put_product(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {
        "name": "Updated Product",
        "description": "Updated description",
        "sku": "sku-1234",
        "manufacturer": "manu-1234",
        "quantity": 20
    }
    resp = requests.put(f"{BASE_URL}/v1/product?productId={product_payload['id']}", headers=headers, json=body)
    data = resp.json()
    is_all_keys_present = set(data.keys()) == {'id', 'name', 'description', 'sku', 'manufacturer', 'quantity', 
                                               'date_added', 'date_last_updated', 'owner_user_id'}
    if is_all_keys_present:
        product_payload['id'] = data['id']
        product_payload['name'] = data['name']
        product_payload['description'] = data['description']
        product_payload['sku'] = data['sku']  
        product_payload['manufacturer'] = data['manufacturer']  
        product_payload['quantity'] = data['quantity']    
    assert resp.status_code == 200 and is_all_keys_present


def test_patch_product_with_invalid_constraints(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {"quantity": 300}
    resp = requests.patch(f"{BASE_URL}/v1/product?productId={product_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 400
    
def test_patch_product_with_invalid_constraints(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {"quantity": -1}
    resp = requests.patch(f"{BASE_URL}/v1/product?productId={product_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 400
    
def test_patch_product(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {"quantity": 99}
    resp = requests.patch(f"{BASE_URL}/v1/product?productId={product_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 200

def test_delete_with_invalid_product(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    resp = requests.delete(f"{BASE_URL}/v1/product?productId={product_payload['id']*2}", headers=headers)
    assert resp.status_code == 404

def test_delete_product(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    resp = requests.delete(f"{BASE_URL}/v1/product?productId={product_payload['id']}", headers=headers)
    assert resp.status_code == 204+1
