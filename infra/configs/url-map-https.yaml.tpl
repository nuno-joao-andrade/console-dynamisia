name: {{URL_MAP_HTTPS}}
description: "Dynamisia Global External ALB URL map (customer /api/*, Back Office /admin/api/*, /a/*->301 /admin/*, /media/*, static bundles)"
defaultService: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendBuckets/{{BACKEND_BUCKET_STATIC}}"
defaultCustomErrorResponsePolicy:
  errorService: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendBuckets/{{BACKEND_BUCKET_STATIC}}"
  errorResponseRules:
    - matchResponseCodes:
        - "404"
      overrideResponseCode: 200
      path: "/app/index.html"
hostRules:
  - hosts:
      - "{{ADMIN_DOMAIN}}"
    pathMatcher: "dynamisia-admin-routes"
  - hosts:
      - "*"
    pathMatcher: "dynamisia-routes"
pathMatchers:
  - name: "dynamisia-routes"
    defaultService: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendBuckets/{{BACKEND_BUCKET_STATIC}}"
    defaultCustomErrorResponsePolicy:
      errorService: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendBuckets/{{BACKEND_BUCKET_STATIC}}"
      errorResponseRules:
        - matchResponseCodes:
            - "404"
          overrideResponseCode: 200
          path: "/app/index.html"
    routeRules:
      - priority: 10
        description: "Back Office API, healthz and SSE stream -> Cloud Run admin-api"
        matchRules:
          - fullPathMatch: "/admin/healthz"
          - fullPathMatch: "/admin/api"
          - prefixMatch: "/admin/api/"
        service: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendServices/{{BACKEND_SERVICE_ADMIN}}"
      - priority: 20
        description: "Isolated Vite Back Office SPA bundle (/admin/index.html, BKO-004)"
        matchRules:
          - fullPathMatch: "/admin"
          - prefixMatch: "/admin/"
        service: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendBuckets/{{BACKEND_BUCKET_STATIC}}"
        customErrorResponsePolicy:
          errorService: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendBuckets/{{BACKEND_BUCKET_STATIC}}"
          errorResponseRules:
            - matchResponseCodes:
                - "404"
              overrideResponseCode: 200
              path: "/admin/index.html"
      - priority: 30
        description: "Legacy /a and /a/overview -> 301 /admin (BKO-030, B.2.3)"
        matchRules:
          - fullPathMatch: "/a"
          - fullPathMatch: "/a/"
          - fullPathMatch: "/a/overview"
        urlRedirect:
          pathRedirect: "/admin"
          redirectResponseCode: MOVED_PERMANENTLY_DEFAULT
          stripQuery: false
      - priority: 31
        description: "Legacy /a/campaign/:id -> 301 /admin/campaigns/:id (B.2.3)"
        matchRules:
          - prefixMatch: "/a/campaign/"
        urlRedirect:
          prefixRedirect: "/admin/campaigns/"
          redirectResponseCode: MOVED_PERMANENTLY_DEFAULT
          stripQuery: false
      - priority: 32
        description: "Legacy /a/payments -> 301 /admin/finance/payments (B.2.3)"
        matchRules:
          - fullPathMatch: "/a/payments"
        urlRedirect:
          pathRedirect: "/admin/finance/payments"
          redirectResponseCode: MOVED_PERMANENTLY_DEFAULT
          stripQuery: false
      - priority: 33
        description: "Legacy /a/trust -> 301 /admin/safety (B.2.3)"
        matchRules:
          - fullPathMatch: "/a/trust"
        urlRedirect:
          pathRedirect: "/admin/safety"
          redirectResponseCode: MOVED_PERMANENTLY_DEFAULT
          stripQuery: false
      - priority: 34
        description: "Legacy /a/help -> 301 /admin/help-cms (B.2.3)"
        matchRules:
          - fullPathMatch: "/a/help"
        urlRedirect:
          pathRedirect: "/admin/help-cms"
          redirectResponseCode: MOVED_PERMANENTLY_DEFAULT
          stripQuery: false
      - priority: 35
        description: "Legacy /a/audit -> 301 /admin/audit-log (B.2.3)"
        matchRules:
          - fullPathMatch: "/a/audit"
        urlRedirect:
          pathRedirect: "/admin/audit-log"
          redirectResponseCode: MOVED_PERMANENTLY_DEFAULT
          stripQuery: false
      - priority: 36
        description: "Legacy /a/* catch-all -> 301 /admin/* (BKO-030, B.2.3)"
        matchRules:
          - prefixMatch: "/a/"
        urlRedirect:
          prefixRedirect: "/admin/"
          redirectResponseCode: MOVED_PERMANENTLY_DEFAULT
          stripQuery: false
      - priority: 40
        description: "Customer REST API, healthz and GET /api/content/{uuid} streaming -> Cloud Run api"
        matchRules:
          - fullPathMatch: "/healthz"
          - prefixMatch: "/api/"
        service: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendServices/{{BACKEND_SERVICE_API}}"
      - priority: 50
        description: "Public media -> private public-media backend bucket"
        matchRules:
          - prefixMatch: "/media/"
        service: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendBuckets/{{BACKEND_BUCKET_MEDIA}}"
  - name: "dynamisia-admin-routes"
    defaultService: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendBuckets/{{BACKEND_BUCKET_STATIC}}"
    defaultCustomErrorResponsePolicy:
      errorService: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendBuckets/{{BACKEND_BUCKET_STATIC}}"
      errorResponseRules:
        - matchResponseCodes:
            - "404"
          overrideResponseCode: 200
          path: "/admin/index.html"
    routeRules:
      - priority: 10
        description: "Back Office API and healthz on dedicated admin hostname -> Cloud Run admin-api"
        matchRules:
          - fullPathMatch: "/admin/healthz"
          - fullPathMatch: "/admin/api"
          - prefixMatch: "/admin/api/"
        service: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendServices/{{BACKEND_SERVICE_ADMIN}}"
      - priority: 15
        description: "Root / on dedicated admin hostname -> 301 /admin (Back Office SPA)"
        matchRules:
          - fullPathMatch: "/"
        urlRedirect:
          pathRedirect: "/admin"
          redirectResponseCode: MOVED_PERMANENTLY_DEFAULT
          stripQuery: false
      - priority: 30
        description: "Legacy /a and /a/overview on admin hostname -> 301 /admin"
        matchRules:
          - fullPathMatch: "/a"
          - fullPathMatch: "/a/"
          - fullPathMatch: "/a/overview"
        urlRedirect:
          pathRedirect: "/admin"
          redirectResponseCode: MOVED_PERMANENTLY_DEFAULT
          stripQuery: false
      - priority: 36
        description: "Legacy /a/* on admin hostname -> 301 /admin/*"
        matchRules:
          - prefixMatch: "/a/"
        urlRedirect:
          prefixRedirect: "/admin/"
          redirectResponseCode: MOVED_PERMANENTLY_DEFAULT
          stripQuery: false
      - priority: 40
        description: "Watermarked media preview streaming on admin hostname -> Cloud Run api"
        matchRules:
          - prefixMatch: "/api/content/"
        service: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendServices/{{BACKEND_SERVICE_API}}"
      - priority: 50
        description: "Public media on admin hostname -> public-media backend bucket"
        matchRules:
          - prefixMatch: "/media/"
        service: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendBuckets/{{BACKEND_BUCKET_MEDIA}}"
tests:
  - description: "Customer REST API routes go to Cloud Run api backend service"
    host: "{{PRIMARY_DOMAIN}}"
    path: "/api/v1/healthz"
    service: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendServices/{{BACKEND_SERVICE_API}}"
  - description: "Streamed private content /api/content/{uuid} goes to Cloud Run api backend service"
    host: "{{PRIMARY_DOMAIN}}"
    path: "/api/content/01936d20-0000-7000-8000-000000000001"
    service: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendServices/{{BACKEND_SERVICE_API}}"
  - description: "Back Office API routes on primary domain go to Cloud Run admin-api backend service"
    host: "{{PRIMARY_DOMAIN}}"
    path: "/admin/api/healthz"
    service: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendServices/{{BACKEND_SERVICE_ADMIN}}"
  - description: "Back Office API routes on admin hostname go to Cloud Run admin-api backend service"
    host: "{{ADMIN_DOMAIN}}"
    path: "/admin/api/healthz"
    service: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendServices/{{BACKEND_SERVICE_ADMIN}}"
  - description: "Legacy /a/* paths redirect with 301 to /admin/* (BKO-030)"
    host: "{{PRIMARY_DOMAIN}}"
    path: "/a/users"
    expectedOutputUrl: "http://{{PRIMARY_DOMAIN}}/admin/users"
    expectedRedirectResponseCode: 301
  - description: "Back Office SPA routes go to static backend bucket (/admin/index.html fallback)"
    host: "{{PRIMARY_DOMAIN}}"
    path: "/admin/matching"
    service: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendBuckets/{{BACKEND_BUCKET_STATIC}}"
  - description: "Public media routes go to public-media backend bucket"
    host: "{{PRIMARY_DOMAIN}}"
    path: "/media/public/sample.webp"
    service: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendBuckets/{{BACKEND_BUCKET_MEDIA}}"
  - description: "Marketing & customer SPA routes go to static backend bucket"
    host: "{{PRIMARY_DOMAIN}}"
    path: "/b/dash"
    service: "https://www.googleapis.com/compute/v1/projects/{{PROJECT_ID}}/global/backendBuckets/{{BACKEND_BUCKET_STATIC}}"
