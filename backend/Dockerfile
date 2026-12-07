FROM golang:1.26-alpine AS builder

WORKDIR /app
COPY go.mod go.sum* ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /bin/pth-server ./cmd/server

FROM alpine:3.20

RUN addgroup -S pth && adduser -S pth -G pth
USER pth

WORKDIR /app
COPY --from=builder /bin/pth-server /app/pth-server

EXPOSE 8080
CMD ["/app/pth-server"]
