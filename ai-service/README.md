# DermaCare AI service

This is a research prototype that uses Groq vision to describe visible skin
features. It is not a medical device, diagnostic system, or substitute for a
clinician. Its output is inconclusive and must not be used to make treatment
decisions or delay medical care. Uploaded images are sent to Groq for
processing; review Groq's current privacy and data-retention terms before use.

## Dataset and storage

The Kaggle dataset [Skin Disease Dataset](https://www.kaggle.com/datasets/pacificrm/skindiseasedataset)
lists 22 image classes and a download size of about 1.47 GB. Its Kaggle page
lists CC0, but verify the dataset details and image provenance before any
deployment. The listing alone does not establish clinical quality, class
balance, or performance on user-submitted photos.

Install the Kaggle CLI and configure your own Kaggle API credentials, then
download the dataset outside Git:

```powershell
kaggle datasets download -d pacificrm/skindiseasedataset -p .\data --unzip
```

Keep the original dataset. The training loader resizes images to 224×224 while
loading them, so it reduces RAM and compute use but does not reduce the 1.47 GB
download or the extracted files on disk.

## Train

Use Python 3.12. Install the training requirements, which include PyTorch and
TorchVision in addition to the service dependencies:

```powershell
python -m pip install -r .\requirements-training.txt
python -m pip install kaggle
kaggle datasets download -d pacificrm/skindiseasedataset -p .\data --unzip
python .\train.py --data-dir .\data --epochs 5
```

For deployment, install only `requirements.txt`; the hosted Groq vision service
does not load the local PyTorch classifier.

The trainer locates the dataset's `train/<class>` and `test/<class>` folders,
creates a deterministic stratified validation split from the training set,
and reserves the Kaggle test split for final evaluation. It uses
MobileNetV3-Small with ImageNet initialization, class-balanced sampling, and
224×224 inputs. The checkpoint and metrics are written under `artifacts/`,
which is ignored by Git.

For machines without pretrained weights cached, training downloads the
MobileNetV3-Small ImageNet weights. Pass `--scratch` to train without them
(usually a worse choice for a small dataset).

## Run the service

Set a long random `AI_SERVICE_API_KEY` and a Groq API key. Protect this service
behind the website backend; do not call it directly from browser code or expose
either key.

Groq image analysis requires a Groq model that explicitly supports image input.
Before selecting `GROQ_MODEL`, verify the key's available model list. Using a
text-only model will intentionally fail with a provider error rather than return
a fabricated skin result.

```powershell
$env:AI_SERVICE_API_KEY = "replace-with-a-long-random-secret"
$env:GROQ_API_KEY = "replace-with-your-groq-api-key"
# Optional; defaults to Groq's vision-capable Qwen 3.8 27B model
$env:GROQ_MODEL = "qwen/qwen3.8-27b"
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

`POST /predict` accepts multipart form data with an `image` field and the
`X-AI-Service-Key` header. Images are validated locally, resized and JPEG
encoded, then sent to Groq using its multimodal chat-completions API. The model
is instructed to return one of a small set of non-diagnostic visual labels;
responses outside that set are rejected. The JSON result has `label`,
`confidence` (`null` because the vision model does not provide calibrated
class probabilities), `uncertain` (`true`), `qualityWarnings`,
`topPredictions` (empty), `modelVersion`, and a disclaimer. `GET /health` is a
liveness check only.

The API is called only by the authenticated website Node backend. Set
`AI_SERVICE_URL` and `AI_SERVICE_API_KEY` in the backend environment to the
AI service base URL and matching service key. The Node backend forwards image
uploads, persists the structured Groq response and model version, stores the
private image in MongoDB GridFS, and creates educational recommendations.
