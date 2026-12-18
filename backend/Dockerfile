# Multi-stage hardened distroless build for Dynamisia modular monolith (TEC-P1, TEC-PORT-1)
FROM rust:1-slim-bookworm AS builder
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
COPY bin ./bin
COPY migrations ./migrations
RUN cargo build --release --bin dynamisia

FROM gcr.io/distroless/cc-debian12:nonroot
WORKDIR /app
COPY --from=builder /app/target/release/dynamisia /usr/local/bin/dynamisia
ENV PORT=9000 API_PORT=9000 ADMIN_API_PORT=9001 WORKER_PORT=9002
EXPOSE 9000 9001 9002
ENTRYPOINT ["/usr/local/bin/dynamisia"]
