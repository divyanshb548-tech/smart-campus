# Smart Campus AI Service

Planned Python/FastAPI service for image-based complaint classification and, in a later phase, CCTV event analysis.

The service is intentionally not connected to real images or camera feeds yet. Before enabling predictions, define the approved defect taxonomy, collect and label representative campus images, evaluate model performance, and add human-review thresholds.

Suggested initial setup (Python 3.11+):

```bash
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install fastapi uvicorn pydantic
```
