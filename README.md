# 🌍 Microsoft Entra ID (M365) — Real-Time GeoIP & 3D Threat Map Observability

Laboratório ponta a ponta desenvolvido em **Python**, **Kubernetes (K3s)** e **Grafana Alloy** para monitoramento geográfico em tempo real de autenticações, falhas de login e bloqueios de Acesso Condicional no **Microsoft Entra ID (Azure AD)**, com visualização em **Globo 3D interativo** no **Grafana Cloud**.

---

## 🎯 Objetivo

Validar toda a arquitetura de coleta, parsing de logs, enriquecimento geográfico (GeoIP), regras de alerta e visualização executiva em um ambiente controlado antes da virada para o Tenant de produção do cliente — simulando tráfego global distribuído em **33 países** e injetando ondas dinâmicas de ataques (força bruta, credenciais inválidas e bloqueios de *Conditional Access*).

---

## 🚀 Tecnologias Utilizadas

* **Python 3.11 / 3.12** (`requests`, `prometheus-client`, `ThreadingHTTPServer`)
* **Kubernetes (K3s)** & **Docker**
* **Microsoft Office 365 Management Activity API** & **Microsoft Graph API (`/v1.0/auditLogs/signIns`)**
* **Grafana Alloy** (Pipeline de processamento, extração de labels JSON e envio Cloud)
* **Grafana Loki** (Armazenamento e consultas analíticas em **LogQL**)
* **Prometheus** & **Grafana Private Data Source Connect (PDC)** (Métricas em **PromQL** com zero custo de *Remote Write*)
* **Grafana Business Charts (Apache ECharts)** (Renderização matemática do Globo 3D com projeção ortográfica e arcos geodésicos)

---

## ⚙️ Funcionalidades

* **Simulador Realista da API Microsoft (`mock-api`)**:
  * Emissão de tokens OAuth2 (`client_credentials`), assinaturas de feeds, paginação de blobs e rota nativa de *Sign-in Logs*.
  * Distribuição global ponderada em **33 países** com coordenadas reais (`Country`, `City`, `Latitude`, `Longitude`, `ClientIP`).
  * **Motor de Injeção Dinâmica e Periódica de Falhas**: A cada ciclo rotativo, sorteia de 2 a 5 países para sofrerem anomalias/ataques (taxa de falha entre **25% e 75%** com códigos reais do Entra ID: `50126` senha inválida, `53003` Acesso Condicional e `50053` conta bloqueada), mantendo os demais países em operação normal (`<= 1%`).
* **Coletor & Exporter Híbrido (`exporter`)**:
  * Coleta contínua de logs de auditoria e métricas operacionais (saúde de serviços M365, atividades de e-mail, spam/phishing, bloqueios do Defender e validade de *client secrets*).
  * Despacho simultâneo de logs estruturados para o **Grafana Alloy / Loki** e exposição de métricas Prometheus em `/metrics` (`:9115`).
  * Chave `USE_REAL_AZURE=true|false` para alternar do Mock para o Tenant real da Microsoft sem alterar código.
* **Globo 3D Interativo & Tabela Analítica**:
  * Arcos animados conectando os países de origem ao **Tenant M365**.
  * Coloração dinâmica automática: **🔵 Azul** para tráfego normal e **🔴 Vermelho (`#F2495C`)** para origens com taxa de falha crítica (`>= 20%`).

---

## 🏗️ Arquitetura do Fluxo de Dados

```mermaid
flowchart LR
    subgraph K3s["Cluster Kubernetes (K3s)"]
        MOCK["Mock Microsoft 365 API<br/>(GeoIP + Injeção Dinâmica de Falhas)"]
        EXP["M365 Python Exporter<br/>(:9115 /metrics & Loki Push)"]
        ALLOY["Grafana Alloy<br/>(JSON Stage & Labels)"]
        PROM["Prometheus Local<br/>(:9090)"]
        PDC["Grafana PDC Agent<br/>(Túnel Privado)"]
    end

    subgraph Cloud["Grafana Cloud"]
        LOKI_CLOUD["Grafana Cloud Loki<br/>(LogQL)"]
        GLOBE["Dashboard Globo 3D & SOC<br/>(ECharts + Tabela de Falhas)"]
    end

    MOCK -->|OAuth2 + Audit Blobs| EXP
    EXP -->|HTTP Push :9999| ALLOY
    EXP -->|Scrape :9115| PROM
    ALLOY -->|Logs Enriquecidos| LOKI_CLOUD
    PROM <-->|Query via PDC| PDC
    PDC --> GLOBE
    LOKI_CLOUD --> GLOBE
```

---

## 📂 Estrutura do Projeto

```text
m365-entra-geoip-observability/
├── src/
│   ├── mock-api/
│   │   ├── app.py                  # Simulador Entra ID & Graph API com falhas dinâmicas por país
│   │   └── Dockerfile
│   └── exporter/
│       ├── exporter.py             # Coletor Python (Prometheus Exporter + Loki Push)
│       └── Dockerfile
├── alloy/
│   └── config.alloy                # Pipeline do Grafana Alloy (Parsing JSON e envio ao Loki Cloud)
├── dashboards/
│   ├── globe-3d-echarts.js         # Código do Globo 3D interativo (Business Charts / Apache ECharts)
│   └── queries-logql-promql.md     # Queries LogQL e PromQL utilizadas nos painéis e tabelas
├── k8s/
│   └── k3s-deployment.yaml         # Manifestos Kubernetes (Deployments e Services)
├── docker-compose.yml              # Subida rápida local com Docker Compose
├── requirements.txt                # Dependências Python do Exporter
└── README.md
```

---

## 🔎 Bastidores: Principais Queries (LogQL)

### 1. Globo 3D — Origens e Detecção de Anomalias
```logql
# Query A — Volume total de logins e coordenadas por país
sum by (Country, Latitude, Longitude) (
  count_over_time({job="m365-audit"} | json | Operation = "UserLoggedIn" | Country != "" [$__range])
)

# Query B — Logins sem sucesso (destaca arcos em Vermelho quando Taxa >= 20%)
sum by (Country) (
  count_over_time({job="m365-audit"} | json | Operation = "UserLoggedIn" | Country != "" | ResultStatus != "Success" [$__range])
)
```

### 2. Tabela — Taxa de Falha (%) por País
```logql
(
  sum by (Country) (count_over_time({job="m365-audit"} | json | Operation = "UserLoggedIn" | Country != "" | ResultStatus != "Success" [$__range]))
  or
  (0 * sum by (Country) (count_over_time({job="m365-audit"} | json | Operation = "UserLoggedIn" | Country != "" [$__range])))
)
/
sum by (Country) (count_over_time({job="m365-audit"} | json | Operation = "UserLoggedIn" | Country != "" [$__range]))
```

---

## ▶️ Como Executar

### Opção 1: No Kubernetes (K3s)
```bash
# 1. Build e importação das imagens para o containerd do K3s
docker build -t local/mock-m365:latest ./src/mock-api
docker save local/mock-m365:latest | k3s ctr images import -

docker build -t local/m365-exporter:latest -f ./src/exporter/Dockerfile .
docker save local/m365-exporter:latest | k3s ctr images import -

# 2. Deploy dos manifestos
kubectl apply -f k8s/k3s-deployment.yaml

# 3. Validar métricas exportadas
curl http://127.0.0.1:30915/metrics | grep m365_identity_logins_by_country_total
```

### Opção 2: Via Docker Compose
```bash
docker compose up -d --build
curl http://127.0.0.1:9115/metrics
```
