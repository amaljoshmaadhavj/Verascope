import io
import json
from fastapi.testclient import TestClient
from app.main import app
from app.utils.gemini import GeminiConfigError

client = TestClient(app)

def test_liveness_endpoint_no_api_key():
    # Create a dummy image
    dummy_image = io.BytesIO(b"dummy image data")
    
    response = client.post(
        "/liveness/gemini-analyze",
        files={"file": ("test.jpg", dummy_image, "image/jpeg")}
    )
    
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.json()}")
    
    assert response.status_code == 503
    assert "GEMINI_API_KEY not set" in response.json()["detail"]
    print("Test passed: Endpoint correctly identifies missing API key and handles the error.")

if __name__ == "__main__":
    print("Testing the endpoint...")
    test_liveness_endpoint_no_api_key()
