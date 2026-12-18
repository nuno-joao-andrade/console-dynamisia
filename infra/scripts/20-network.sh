#!/usr/bin/env bash
# Step 20: Custom VPC, Direct VPC Egress subnet, Cloud NAT static IP, PSA (Cloud SQL), and PSC (Valkey).
# Reference: portal-dyna-dev-technical-spec.md Section 10 (TEC-NET-1..4).

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/../lib/common.sh"

require_vars PROJECT_ID REGION VPC_NAME SUBNET_NAME SUBNET_CIDR \
  PSA_RANGE_NAME PSA_PREFIX_LENGTH PSC_SUBNET_NAME PSC_SUBNET_CIDR PSC_POLICY_NAME \
  ROUTER_NAME NAT_NAME NAT_IP_NAME

log_step "20-network: Provisioning VPC, subnets, Cloud NAT static IP, PSA, and PSC in ${PROJECT_ID}"

if resource_exists gcloud compute networks describe "${VPC_NAME}" --project="${PROJECT_ID}" --quiet; then
  log_info "VPC network ${VPC_NAME} already exists"
else
  log_info "Creating custom-mode VPC ${VPC_NAME}"
  run_cmd gcloud compute networks create "${VPC_NAME}" \
    --subnet-mode=custom \
    --bgp-routing-mode=regional \
    --project="${PROJECT_ID}" \
    --quiet
fi

if resource_exists gcloud compute networks subnets describe "${SUBNET_NAME}" \
  --region="${REGION}" --project="${PROJECT_ID}" --quiet; then
  log_info "Subnet ${SUBNET_NAME} (${REGION}) already exists"
else
  log_info "Creating Cloud Run Direct VPC Egress subnet ${SUBNET_NAME} (${SUBNET_CIDR})"
  run_cmd gcloud compute networks subnets create "${SUBNET_NAME}" \
    --network="${VPC_NAME}" \
    --region="${REGION}" \
    --range="${SUBNET_CIDR}" \
    --enable-private-ip-google-access \
    --project="${PROJECT_ID}" \
    --quiet
fi

if resource_exists gcloud compute networks subnets describe "${PSC_SUBNET_NAME}" \
  --region="${REGION}" --project="${PROJECT_ID}" --quiet; then
  log_info "PSC subnet ${PSC_SUBNET_NAME} (${REGION}) already exists"
else
  log_info "Creating PSC subnet ${PSC_SUBNET_NAME} (${PSC_SUBNET_CIDR}) for Memorystore Valkey"
  run_cmd gcloud compute networks subnets create "${PSC_SUBNET_NAME}" \
    --network="${VPC_NAME}" \
    --region="${REGION}" \
    --range="${PSC_SUBNET_CIDR}" \
    --enable-private-ip-google-access \
    --project="${PROJECT_ID}" \
    --quiet
fi

# Static external IP + Cloud Router + Cloud NAT for outbound APIs (TEC-NET-3)
if resource_exists gcloud compute addresses describe "${NAT_IP_NAME}" \
  --region="${REGION}" --project="${PROJECT_ID}" --quiet; then
  log_info "Static NAT egress IP ${NAT_IP_NAME} already exists"
else
  log_info "Reserving static NAT egress IP ${NAT_IP_NAME} in ${REGION}"
  run_cmd gcloud compute addresses create "${NAT_IP_NAME}" \
    --region="${REGION}" \
    --network-tier=PREMIUM \
    --project="${PROJECT_ID}" \
    --quiet
fi

if resource_exists gcloud compute routers describe "${ROUTER_NAME}" \
  --region="${REGION}" --project="${PROJECT_ID}" --quiet; then
  log_info "Cloud Router ${ROUTER_NAME} already exists"
else
  log_info "Creating Cloud Router ${ROUTER_NAME}"
  run_cmd gcloud compute routers create "${ROUTER_NAME}" \
    --network="${VPC_NAME}" \
    --region="${REGION}" \
    --project="${PROJECT_ID}" \
    --quiet
fi

if resource_exists gcloud compute routers nats describe "${NAT_NAME}" \
  --router="${ROUTER_NAME}" --region="${REGION}" --project="${PROJECT_ID}" --quiet; then
  log_info "Cloud NAT ${NAT_NAME} already exists"
else
  log_info "Creating Cloud NAT ${NAT_NAME} bound to static IP ${NAT_IP_NAME}"
  run_cmd gcloud compute routers nats create "${NAT_NAME}" \
    --router="${ROUTER_NAME}" \
    --region="${REGION}" \
    --nat-custom-subnet-ip-ranges="${SUBNET_NAME}" \
    --nat-external-ip-pool="${NAT_IP_NAME}" \
    --enable-logging \
    --log-filter=ERRORS_ONLY \
    --project="${PROJECT_ID}" \
    --quiet
fi

# Private Services Access (PSA) IP range and peering for Cloud SQL (TEC-NET-2)
if resource_exists gcloud compute addresses describe "${PSA_RANGE_NAME}" \
  --global --project="${PROJECT_ID}" --quiet; then
  log_info "PSA internal range ${PSA_RANGE_NAME} already exists"
else
  log_info "Reserving PSA internal range ${PSA_RANGE_NAME} (/${PSA_PREFIX_LENGTH})"
  run_cmd gcloud compute addresses create "${PSA_RANGE_NAME}" \
    --global \
    --purpose=VPC_PEERING \
    --prefix-length="${PSA_PREFIX_LENGTH}" \
    --network="${VPC_NAME}" \
    --project="${PROJECT_ID}" \
    --quiet
fi

log_info "Ensuring Private Services Access peering with servicenetworking.googleapis.com"
if [[ "${DRY_RUN}" == "1" ]]; then
  run_cmd gcloud services vpc-peerings connect \
    --service=servicenetworking.googleapis.com \
    --ranges="${PSA_RANGE_NAME}" \
    --network="${VPC_NAME}" \
    --project="${PROJECT_ID}" \
    --quiet
else
  EXISTING_PEERING="$(gcloud services vpc-peerings list \
    --network="${VPC_NAME}" \
    --service=servicenetworking.googleapis.com \
    --format="value(network)" \
    --project="${PROJECT_ID}" \
    --quiet || true)"
  if [[ -n "${EXISTING_PEERING}" ]]; then
    log_info "VPC peering with servicenetworking.googleapis.com already exists; ensuring range ${PSA_RANGE_NAME}"
    run_cmd gcloud services vpc-peerings update \
      --service=servicenetworking.googleapis.com \
      --ranges="${PSA_RANGE_NAME}" \
      --network="${VPC_NAME}" \
      --force \
      --project="${PROJECT_ID}" \
      --quiet
  else
    run_cmd gcloud services vpc-peerings connect \
      --service=servicenetworking.googleapis.com \
      --ranges="${PSA_RANGE_NAME}" \
      --network="${VPC_NAME}" \
      --project="${PROJECT_ID}" \
      --quiet
  fi
fi

# Private Service Connect (PSC) service connection policy for Memorystore for Valkey (TEC-NET-2)
if resource_exists gcloud network-connectivity service-connection-policies describe "${PSC_POLICY_NAME}" \
  --region="${REGION}" --project="${PROJECT_ID}" --quiet; then
  log_info "Service connection policy ${PSC_POLICY_NAME} already exists"
else
  log_info "Creating gcp-memorystore PSC service connection policy ${PSC_POLICY_NAME}"
  run_cmd gcloud network-connectivity service-connection-policies create "${PSC_POLICY_NAME}" \
    --network="${VPC_NAME}" \
    --service-class=gcp-memorystore \
    --subnets="https://www.googleapis.com/compute/v1/projects/${PROJECT_ID}/regions/${REGION}/subnetworks/${PSC_SUBNET_NAME}" \
    --region="${REGION}" \
    --project="${PROJECT_ID}" \
    --quiet
fi
