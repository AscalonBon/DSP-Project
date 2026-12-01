# DermaCare AI service

This is a research prototype for classifying skin images. It is not a medical
device, diagnostic system, or substitute for a clinician. Do not use its
predictions to make treatment decisions or delay medical care.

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

Use Python 3.12 for the server environment. Install CPU or CUDA PyTorch
according to the machine you will train on, then install the remaining
dependencies:

```powershell
python -m pip install -r .\requirements.txt
python -m pip install kaggle
kaggle datasets download -d pacificrm/skindiseasedataset -p .\data --unzip
python .\train.py --data-dir .\data --epochs 5
```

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

Set a long random `AI_SERVICE_API_KEY` and point `MODEL_PATH` at the trained
checkpoint. Protect this service behind the website backend; do not call it
directly from browser code or expose its key.

```powershell
$env:AI_SERVICE_API_KEY = "replace-with-a-long-random-secret"
$env:MODEL_PATH = ".\artifacts\skin_finding_mobilenet_v3_small.pth"
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

`POST /predict` accepts multipart form data with an `image` field and the
`X-AI-Service-Key` header. The JSON result has `label`, `confidence`,
`uncertain`, `qualityWarnings`, `topPredictions`, `modelVersion`, and a
non-diagnostic disclaimer. The confidence is the model's raw softmax score,
not a calibrated probability. `GET /health` is a liveness check only.

The API is designed to be called server-to-server. The website's Node backend
still needs to forward its authenticated image-upload request to this service
and persist the response before the feature is available end to end.
