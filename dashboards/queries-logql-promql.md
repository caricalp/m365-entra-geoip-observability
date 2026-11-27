# 📊 Catálogo de Queries (LogQL & PromQL) — Dashboard Globo 3D M365

## 1. Globo 3D (*M365 — Mapa global de acessos*)

* **Query A — Volume Total de Logins e Coordenadas por País:**
  ```logql
  sum by (Country, Latitude, Longitude) (count_over_time({job="m365-audit"} | json | Operation = "UserLoggedIn" | Country != "" [$__range]))
  ```
* **Query B — Total de Falhas por País (Aciona cor 🔴 Vermelha quando Taxa ≥ 20%):**
  ```logql
  sum by (Country) (count_over_time({job="m365-audit"} | json | Operation = "UserLoggedIn" | Country != "" | ResultStatus != "Success" [$__range]))
  ```

---

## 2. Tabela (*Países por taxa de falha e volume*)

* **Query A — Logins:**
  ```logql
  sum by (Country) (count_over_time({job="m365-audit"} | json | Operation = "UserLoggedIn" | Country != "" [$__range]))
  ```
* **Query B — Usuários distintos:**
  ```logql
  count by (Country) (sum by (Country, UserId) (count_over_time({job="m365-audit"} | json | Operation = "UserLoggedIn" | Country != "" [$__range])))
  ```
* **Query C — Sem sucesso:**
  ```logql
  sum by (Country) (count_over_time({job="m365-audit"} | json | Operation = "UserLoggedIn" | Country != "" | ResultStatus != "Success" [$__range])) or (0 * sum by (Country) (count_over_time({job="m365-audit"} | json | Operation = "UserLoggedIn" | Country != "" [$__range])))
  ```
* **Query D — Taxa de falha (`Percent 0.0-1.0`):**
  ```logql
  (sum by (Country) (count_over_time({job="m365-audit"} | json | Operation = "UserLoggedIn" | Country != "" | ResultStatus != "Success" [$__range])) or (0 * sum by (Country) (count_over_time({job="m365-audit"} | json | Operation = "UserLoggedIn" | Country != "" [$__range])))) / sum by (Country) (count_over_time({job="m365-audit"} | json | Operation = "UserLoggedIn" | Country != "" [$__range]))
  ```

---

## 3. KPIs Superiores (PromQL / LogQL)

* **Total de Logins:** `round(sum(increase(m365_identity_logins_by_country_total[$__range])))`
* **Países de Origem:** `count(count by (country) (increase(m365_identity_logins_by_country_total[$__range]) > 0))`
* **Logins sem Sucesso:** `round(sum(increase(m365_identity_logins_by_country_total{result_status="Failed"}[$__range])))`
* **Usuários no Diretório:** `m365_users_total`
