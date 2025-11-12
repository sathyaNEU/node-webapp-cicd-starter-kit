import pytest
import copy
import requests
import base64
from pydantic import BaseModel
import os
from datetime import datetime
class UserResponse(BaseModel):
    id: int
    first_name: str
    last_name: str
    username: str
    account_created: datetime
    account_updated: datetime

class ProductResponse(BaseModel):
    id: int
    name: str
    description: str
    sku: str
    manufacturer: str
    quantity: int
    date_added: datetime
    date_last_updated: datetime
    owner_user_id: int

class ImageResponse(BaseModel):
    id: int
    product_id: int
    file_name: str
    date_added: datetime
    s3_key: str

BASE_URL = "http://localhost:3000"

def validate_response_model(response_data, model_class):
    try:
        model_class(**response_data)
        return True
    except Exception as e:
        print(f"Validation error: {e}")
        return False

def is_all_headers_present(response):
    return (response.headers.get('Cache-Control') == 'no-cache, no-store, must-revalidate') and (response.headers.get('Pragma') == 'no-cache') and (response.headers.get('X-Content-Type-Options') == 'nosniff')
    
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

@pytest.fixture(scope="module")
def user_payload_1():
    return {
        "first_name": "John",
        "last_name": "Doe",
        "username": "johndoe1@domain.com",
        "password": "Secret@123"
    }

def test_create_new_user(user_payload):
    resp = requests.post(f"{BASE_URL}/v1/user", json=user_payload)
    data = resp.json()
    if 'id' in data:
        user_payload['id'] = data['id']
    requests.get(f"{BASE_URL}/v1/user/validate?username={user_payload['username']}&token={data['token']}")
    assert resp.status_code == 201 and is_all_headers_present(resp) and validate_response_model(data, UserResponse)
    
def test_create_new_user_1(user_payload_1):
    resp = requests.post(f"{BASE_URL}/v1/user", json=user_payload_1)
    data = resp.json()
    if 'id' in data:
        user_payload_1['id'] = data['id']
    requests.get(f"{BASE_URL}/v1/user/validate?username={user_payload_1['username']}&token={data['token']}")
    assert resp.status_code == 201 and is_all_headers_present(resp) and validate_response_model(data, UserResponse)
    
def test_user_conflict(user_payload):
    clone_user_payload = copy.deepcopy(user_payload)
    clone_user_payload.pop("id", None)
    resp = requests.post(f"{BASE_URL}/v1/user", json=clone_user_payload)
    assert resp.status_code == 409 and is_all_headers_present(resp)

def test_get_user_without_basic_auth(user_payload):
    resp = requests.get(f"{BASE_URL}/v1/user/{user_payload['id']}")
    assert resp.status_code == 401 and is_all_headers_present(resp)

def test_get_user_with_wrong_cred(user_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"]*2)
    resp = requests.get(f"{BASE_URL}/v1/user/{user_payload['id']}", headers=headers)
    assert resp.status_code == 401 and is_all_headers_present(resp) 

def test_get_user_with_auth(user_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    resp = requests.get(f"{BASE_URL}/v1/user/{user_payload['id']}", headers=headers)
    data = resp.json()
    assert resp.status_code == 200 and is_all_headers_present(resp) and validate_response_model(data, UserResponse)


def test_update_user_with_wrong_cred(user_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"]*2)
    body = {
        "first_name": "Johnny",
        "last_name": "Doe",
        "password": "Secret@123"
    }
    resp = requests.put(f"{BASE_URL}/v1/user/{user_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 401 and is_all_headers_present(resp)
    
def test_update_invalid_user(user_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {
        "first_name": "Johnny",
        "last_name": "Doe",
        "password": "Secret@123"
    }
    resp = requests.put(f"{BASE_URL}/v1/user/{user_payload['id']*83}", headers=headers, json=body)
    assert resp.status_code == 401 and is_all_headers_present(resp)
    
def test_update_user_with_partial_payload(user_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {
        "first_name": "Johnny",
        "password": "Secret@123"
    }
    resp = requests.put(f"{BASE_URL}/v1/user/{user_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 400 and is_all_headers_present(resp)
    
def test_update_user(user_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {
        "first_name": "Johnny",
        "last_name": "Doe",
        "password": "Secret@123"
    }
    resp = requests.put(f"{BASE_URL}/v1/user/{user_payload['id']}", headers=headers, json=body)
    data = resp.json()
    if 'id' in data:
        user_payload['id'] = data['id']
        user_payload['first_name'] = data['first_name']
        user_payload['last_name'] = data['last_name']
    assert resp.status_code == 200 and is_all_headers_present(resp) and validate_response_model(data, UserResponse)

@pytest.fixture(scope="module")
def product_payload():
    return {
        "name": "Test Product",
        "description": "A sample product",
        "sku": "sku-1234",
        "manufacturer": "ACME Corp",
        "quantity": 10
    }
    
@pytest.fixture(scope="module")
def product_payload_1():
    return {
        "name": "Test Product 1",
        "description": "A sample product",
        "sku": "sku-12345",
        "manufacturer": "ACME Corp",
        "quantity": 12
    }

def test_healthz():
    resp = requests.get(f"{BASE_URL}/healthz")
    assert resp.status_code == 200 and is_all_headers_present(resp)
  
def test_create_product_without_basic_auth(user_payload, product_payload):
    resp = requests.post(f"{BASE_URL}/v1/product", json=product_payload)
    assert resp.status_code == 401 and is_all_headers_present(resp)
        
def test_create_product(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    resp = requests.post(f"{BASE_URL}/v1/product", headers=headers, json=product_payload)
    data = resp.json()
    if 'id' in data:
        product_payload['id'] = data['id']
    assert resp.status_code == 201 and is_all_headers_present(resp) and validate_response_model(data, ProductResponse)

def test_create_product_1(user_payload, product_payload_1):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    resp = requests.post(f"{BASE_URL}/v1/product", headers=headers, json=product_payload_1)
    data = resp.json()
    if 'id' in data:
        product_payload_1['id'] = data['id']
    assert resp.status_code == 201 and is_all_headers_present(resp) and validate_response_model(data, ProductResponse)

 
def test_create_product_with_partial_payload(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    clone_product_payload = copy.deepcopy(product_payload)
    clone_product_payload.pop("id", None)
    clone_product_payload.pop("sku")
    resp = requests.post(f"{BASE_URL}/v1/product", headers=headers, json=clone_product_payload)
    assert resp.status_code == 400 and is_all_headers_present(resp)

def test_create_product_invalid_data_type(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    clone_product_payload = copy.deepcopy(product_payload)
    clone_product_payload.pop("id", None)
    clone_product_payload["sku"]="sku-12345"
    clone_product_payload["quantity"]="20"
    clone_product_payload["name"]="^_^"
    resp = requests.post(f"{BASE_URL}/v1/product", headers=headers, json=clone_product_payload)
    assert resp.status_code == 400 and is_all_headers_present(resp)

def test_get_product(product_payload):
    resp = requests.get(f"{BASE_URL}/v1/product/{product_payload['id']}")
    data = resp.json()
    assert resp.status_code == 200 and is_all_headers_present(resp) and validate_response_model(data, ProductResponse)
    
def test_product_not_found(product_payload):
    resp = requests.get(f"{BASE_URL}/v1/product/{product_payload['id']*954}")
    assert resp.status_code == 404 and is_all_headers_present(resp) 

def test_put_product_with_partial_payload(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {
        "description": "Updated description",
        "sku": "sku-1234",
        "manufacturer": "manu-1234",
        "quantity": 20
    }
    resp = requests.put(f"{BASE_URL}/v1/product/{product_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 400 and is_all_headers_present(resp) 
    
def test_put_product_with_invalid_data_type(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {
        "name": "Updated Product",
        "description": 123,
        "sku": "sku-1234",
        "manufacturer": "manu-1234",
        "quantity": 20
    }
    resp = requests.put(f"{BASE_URL}/v1/product/{product_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 400 and is_all_headers_present(resp) 
    
def test_put_product_with_wrong_cred(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"]*2)
    body = {
        "name": "Updated Product",
        "description": "Updated description",
        "sku": "sku-1234",
        "manufacturer": "manu-1234",
        "quantity": 20
    }
    resp = requests.put(f"{BASE_URL}/v1/product/{product_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 401 and is_all_headers_present(resp)

def test_put_product_403(user_payload_1, product_payload):
    headers = make_basic_auth(user_payload_1["username"], user_payload_1["password"])
    body = {
        "name": "Updated Product",
        "description": "Updated description",
        "sku": "sku-9876",
        "manufacturer": "manu-1234",
        "quantity": 20
    }
    resp = requests.put(f"{BASE_URL}/v1/product/{product_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 403 and is_all_headers_present(resp)
    
def test_put_product(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {
        "name": "Updated Product",
        "description": "Updated description",
        "sku": "sku-1234",
        "manufacturer": "manu-1234",
        "quantity": 20
    }
    resp = requests.put(f"{BASE_URL}/v1/product/{product_payload['id']}", headers=headers, json=body)
    data = resp.json()
    if 'id' in data:
        product_payload['id'] = data['id']
        product_payload['name'] = data['name']
        product_payload['description'] = data['description']
        product_payload['sku'] = data['sku']  
        product_payload['manufacturer'] = data['manufacturer']  
        product_payload['quantity'] = data['quantity']    
    assert resp.status_code == 200 and is_all_headers_present(resp) and validate_response_model(data, ProductResponse)


def test_patch_product_with_invalid_constraints(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {"quantity": 300}
    resp = requests.patch(f"{BASE_URL}/v1/product/{product_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 400 and is_all_headers_present(resp) 
    
def test_patch_product_with_invalid_constraints_2(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {"quantity": -1}
    resp = requests.patch(f"{BASE_URL}/v1/product/{product_payload['id']}", headers=headers, json=body)
    assert resp.status_code == 400 and is_all_headers_present(resp) 

def test_patch_product_with_invalid_data_type(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {"quantity": "99"}
    resp = requests.patch(f"{BASE_URL}/v1/product/{product_payload['id']}", headers=headers, json=body)
    data = resp.json()
    assert resp.status_code == 400 and is_all_headers_present(resp)
  
def test_patch_product(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    body = {"quantity": 99}
    resp = requests.patch(f"{BASE_URL}/v1/product/{product_payload['id']}", headers=headers, json=body)
    data = resp.json()
    assert resp.status_code == 200 and is_all_headers_present(resp) and validate_response_model(data, ProductResponse)

def test_delete_with_invalid_product(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    resp = requests.delete(f"{BASE_URL}/v1/product/{product_payload['id']*276}", headers=headers)
    assert resp.status_code == 404 and is_all_headers_present(resp) 

def test_delete_product(user_payload, product_payload):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    resp = requests.delete(f"{BASE_URL}/v1/product/{product_payload['id']}", headers=headers)
    assert resp.status_code == 204 and is_all_headers_present(resp)

def test_upload_product_image(user_payload, product_payload_1):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    from PIL import Image
    import io    
    in_memory_img = io.BytesIO()
    image = Image.new('RGB', (1, 1), color='red')
    image.save(in_memory_img, 'PNG')
    in_memory_img.seek(0)    
    files = {'file': ('test_image.png', in_memory_img, 'image/png')}
    resp = requests.post(
        f"{BASE_URL}/v1/product/{product_payload_1['id']}/image",
        headers=headers,
        files=files
    )
    data = resp.json()
    if 'id' in data:
        product_payload_1['image_id'] = [data['id']]    
    assert resp.status_code == 201 and is_all_headers_present(resp) and validate_response_model(data, ImageResponse)

def test_get_product_images(product_payload_1):
    resp = requests.get(f"{BASE_URL}/v1/product/{product_payload_1['id']}/image")
    data = resp.json()    
    assert resp.status_code == 200 and is_all_headers_present(resp) and all(validate_response_model(image, ImageResponse) for image in data)

def test_delete_product_image(user_payload, product_payload_1):
    headers = make_basic_auth(user_payload["username"], user_payload["password"])
    product_id = product_payload_1["id"]
    image_id = product_payload_1["image_id"][0]

    resp = requests.delete(
        f"{BASE_URL}/v1/product/{product_id}/image/{image_id}",
        headers=headers
    )
    assert resp.status_code == 204

    # Verify image no longer exists
    resp = requests.get(f"{BASE_URL}/v1/product/{product_id}/image")
    data = resp.json()
    assert all(img["id"] != image_id for img in data)

def test_unsupported_endpoint():
    resp = requests.get(f"{BASE_URL}/v1/product")
    assert resp.status_code == 405 and is_all_headers_present(resp) 

def test_unsupported_endpoint_2():
    resp = requests.delete(f"{BASE_URL}/v1/user")
    assert resp.status_code == 405 and is_all_headers_present(resp) 