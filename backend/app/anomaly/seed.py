import os
import requests

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")


def main() -> None:
    resp = requests.post(
        f"{BACKEND_URL}/anomaly/seed",
        json={"count": 5, "ip": "192.168.1.42", "fingerprintHash": "a83f9c109"},
        timeout=10,
    )
    resp.raise_for_status()
    print(resp.json())


if __name__ == "__main__":
    main()
