#!/usr/bin/env bash
# Build và push image CareNAV notification-service lên Google Artifact Registry.
#
# Usage:
#   PROJECT_ID=<gcp-project> ./build.sh                # tag = timestamp YYYYMMDDHHMM
#   PROJECT_ID=<gcp-project> TAG=v1.0.0 ./build.sh     # tag tùy chọn
#
# Override bằng env: TAG, PROJECT_ID, REGION, REPOSITORY, IMAGE_NAME, PLATFORM

set -euo pipefail

: "${PROJECT_ID:?Hay dat PROJECT_ID, vd: PROJECT_ID=carenav-dev ./build.sh}"
REGION="${REGION:-asia-southeast1}"
REPOSITORY="${REPOSITORY:-carenav-docker}"
IMAGE_NAME="${IMAGE_NAME:-carenav-notification-service}"
PLATFORM="${PLATFORM:-linux/amd64}"   # Cloud Run cần amd64

REGISTRY="${REGION}-docker.pkg.dev"
IMAGE_URI="${REGISTRY}/${PROJECT_ID}/${REPOSITORY}/${IMAGE_NAME}"

cd "$(dirname "$0")"

TAG="${TAG:-$(date +%Y%m%d%H%M)}"
GIT_COMMIT="$(git rev-parse --short HEAD 2>/dev/null || echo 'unknown')"
if git rev-parse --is-inside-work-tree >/dev/null 2>&1 && [[ -n "$(git status --porcelain 2>/dev/null)" ]]; then
  GIT_COMMIT="${GIT_COMMIT}-dirty"
fi
GIT_SUBJECT="$(git log -1 --pretty=%s 2>/dev/null || echo '')"

command -v docker >/dev/null || { echo "ERROR: docker not found" >&2; exit 1; }
command -v gcloud >/dev/null || { echo "ERROR: gcloud not found" >&2; exit 1; }

echo "==> Building from commit: ${GIT_COMMIT}${GIT_SUBJECT:+ (${GIT_SUBJECT})}"
echo "==> Configuring Docker auth for ${REGISTRY}"
gcloud auth configure-docker "${REGISTRY}" --quiet

echo "==> Building ${IMAGE_URI}:${TAG} (${PLATFORM})"
docker build --platform "${PLATFORM}" -t "${IMAGE_URI}:${TAG}" .

echo "==> Pushing ${IMAGE_URI}:${TAG}"
docker push "${IMAGE_URI}:${TAG}"

echo "==> Done"
echo "    ${IMAGE_URI}:${TAG}"
echo "    commit: ${GIT_COMMIT}"
