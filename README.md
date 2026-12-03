# Decuise Platform — Internal Operations & Delivery Stack

**Decuise Platform** (`OSS-STACK-DECUISE`) is the unified internal software ecosystem powering **Decuise**'s food delivery operations, executive strategy, engineering workflows, real-time dispatch, and customer/partner applications.

---

## Architecture & Module Map

### 1. Executive Strategy (`decuise-platform/1-executive-strategy`)
| Service | Purpose |
| :--- | :--- |
| `decuise-okr` | Executive OKR tracking, strategic goal alignment, and milestone management |
| `decuise-portfolio` | Enterprise portfolio planning, cross-department roadmaps, and resource allocation |
| `decuise-wiki` | Internal executive knowledge base, SOPs, and company playbooks |
| `decuise-bi` | Business intelligence dashboards, GMV/unit-economics exploration, and SQL analytics |
| `decuise-analytics` | Self-serve operational reporting, cohort queries, and scheduled executive digests |

### 2. Product & Engineering (`decuise-platform/2-product-engineering`)
| Service | Purpose |
| :--- | :--- |
| `decuise-sprints` | Agile sprint planning, issue tracking, and engineering velocity management |
| `decuise-docs` | Structured engineering documentation, architecture specs, and runbooks |
| `decuise-git` | Full-featured internal Git hosting, code review, and CI/CD pipelines |
| `decuise-git-lite` | Lightweight Git service for microservices and rapid internal tooling |

### 3. Operations & Real-Time (`decuise-platform/3-operations-realtime`)
| Service | Purpose |
| :--- | :--- |
| `decuise-city-ops` | City-level operations task boards, zone launch checklists, and SLA tracking |
| `decuise-partners-db` | Spreadsheet-style relational database for restaurant & fleet partner onboarding |
| `decuise-support` | Customer & merchant support ticketing, escalations, and dispute resolution |
| `decuise-it-desk` | Internal IT helpdesk, device provisioning, and access requests |
| `decuise-monitor` | Real-time infrastructure metrics, alerting, and service health monitoring |
| `decuise-flow` | Event-driven workflow automation across orders, notifications, and webhooks |

### 4. Core Delivery Backend (`decuise-platform/4-core-delivery-backend`)
| Service | Purpose |
| :--- | :--- |
| `decuise-core-api` | Core food ordering, restaurant catalog, and checkout backend services |
| `decuise-engine` | Order lifecycle state machine and delivery orchestration engine |
| `decuise-dispatch` | Real-time courier assignment, batching, and dispatch service |

### 5. Client Apps & Routing (`decuise-platform/5-client-apps-and-routing`)
| Service | Purpose |
| :--- | :--- |
| `decuise-apps` | Customer, restaurant, and delivery partner multi-vendor application suite |
| `decuise-logistics-ref` | Logistics, shift scheduling, and cooperative fleet dispatch platform |
| `decuise-routing` | High-performance road-network routing, ETA estimation, and distance matrix engine |

---

## Repository Structure
```text
.
├── README.md
├── .gitignore
├── rename-to-decuise.ps1
└── decuise-platform/
    ├── 1-executive-strategy/
    ├── 2-product-engineering/
    ├── 3-operations-realtime/
    ├── 4-core-delivery-backend/
    └── 5-client-apps-and-routing/
```
