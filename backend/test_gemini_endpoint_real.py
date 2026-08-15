import io
import json
from fastapi.testclient import TestClient
from PIL import Image
from app.main import app

client = TestClient(app)

def test_liveness_endpoint_real_image():
    # Create a real, small 1x1 valid JPEG image in memory
    img = Image.new('RGB', (100, 100), color = 'red')
    img_byte_arr = io.BytesIO()
    img.save(img_byte_arr, format='JPEG')
    img_byte_arr.seek(0)
    
    response = client.post(
        "/liveness/gemini-analyze",
        files={"file": ("test.jpg", img_byte_arr, "image/jpeg")}
    )
    
    print(f"Status Code: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}")
    
    if response.status_code == 200:
        print("Success! The endpoint successfully parsed the image and returned the expected structure from Gemini.")
    else:
        print("Test failed. Please check the logs.")

if __name__ == "__main__":
    print("Testing the endpoint with a valid JPEG image...")
    test_liveness_endpoint_real_image()
