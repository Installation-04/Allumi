<p align="center">
  <img src="docs/images/allumi-banner-en.png" alt="Allumi — Your accounting. Your data." width="1200">
</p>

<h1 align="center">Allumi</h1>

<p align="center">
  <strong>Self-hosted accounting for small businesses in Quebec and Canada.</strong><br>
  Estimates, invoices, payments, taxes and reports, on your own server.
</p>

<p align="center">
  <a href="https://github.com/Installation-04/Allumi/actions/workflows/ci.yml"><img src="https://github.com/Installation-04/Allumi/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <a href="https://github.com/Installation-04/Allumi/releases"><img src="https://img.shields.io/github/v/release/Installation-04/Allumi?include_prereleases&amp;label=version&amp;color=087f5b" alt="Latest version, including prereleases"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-087f5b" alt="MIT license"></a>
  <a href="docs/Installation-Docker.md"><img src="https://img.shields.io/badge/Docker-AMD64%20%7C%20ARM64-2496ed" alt="Docker AMD64 and ARM64"></a>
</p>

<p align="center"><strong>English</strong> · <a href="README.fr.md" lang="fr">Français</a></p>

<p align="center">
  <a href="#install-allumi"><strong>Install Allumi</strong></a> ·
  <a href="#screenshots">Explore the app</a> ·
  <a href="https://github.com/Installation-04/Allumi/wiki">Documentation</a> ·
  <a href="https://github.com/Installation-04/Allumi/releases">Downloads</a>
</p>

Allumi brings sales workflows and accounting together in a web application for small businesses and self-employed professionals. Prepare an estimate, turn it into an invoice, record a payment, reconcile transactions and review your financial reports. The app supports **English and French**, **light and dark themes**, and layouts for desktop and mobile.

You choose where to host your instance and its data. The source code is available under the **MIT license**, and the web, Windows and iPhone clients connect to the same server.

> [!NOTE]
> **Pre-alpha software.** The features below are available in prereleases intended for testing with fictional data. Review the [features and limitations](docs/Fonctionnalites-et-limites.md) before evaluating Allumi for your business.

## Install Allumi

In a **dedicated Ubuntu 22.04/24.04 VM**, open a terminal with `curl` and an account with root or `sudo` privileges, then run:

```sh
curl -fsSL https://raw.githubusercontent.com/Installation-04/Allumi/main/scripts/get.sh | sh
```

The launcher is downloaded directly from this GitHub repository. It detects your operating system and CPU, displays a summary, asks for confirmation and retrieves the latest tagged version, **including prereleases**. It then starts the appropriate installer.

The wizard guides you through the instance address, port and language settings. On Ubuntu, the full installer can install Docker, set up the app and a private PostgreSQL database, configure the firewall and schedule encrypted backups. Images are available for **AMD64 and ARM64**. Allow at least **2 GB of RAM and 5 GB of free disk space** for the images and database.

- **Default port: `28080`.** You can change it in the wizard.
- **Local HTTPS over an IP address:** approve the internal certificate on your devices. [Set up HTTPS trust](docs/HTTPS-local.md).
- **First sign-in:** use the URL and setup token shown at the end to create the administrator and first company.
- **On Proxmox:** run the command **inside an Ubuntu VM**, not on the Proxmox host. [Proxmox guide](docs/Proxmox.md).

[Full installation guide](docs/Installation-Docker.md) · [Read the script before running it](scripts/get.sh) · [First-time setup](docs/Premier-demarrage.md)

<details>
<summary>Check compatibility, select a version or use an existing Docker installation</summary>

<br>

**Diagnostics only**, without installing or changing anything:

```sh
curl -fsSL https://raw.githubusercontent.com/Installation-04/Allumi/main/scripts/get.sh | sh -s -- --check
```

**Install a specific version:**

```sh
curl -fsSL https://raw.githubusercontent.com/Installation-04/Allumi/main/scripts/get.sh | sh -s -- --version v0.4.0-alpha.85
```

**Docker Engine and Compose v2 already installed:**

```sh
curl -fsSL https://raw.githubusercontent.com/Installation-04/Allumi/main/scripts/get.sh | sh -s -- --docker-only
```

This mode uses your existing Docker and Compose installation without configuring the firewall or scheduling backups. The launcher may install Git if it is missing on Debian/Ubuntu and the required privileges are available. See the [installation options](docs/Installation-Docker.md).

</details>

## What you can do

| For your business | In Allumi |
| --- | --- |
| **Manage sales and invoices** | [Estimates](docs/Devis.md), conversion to draft invoices, posted invoices, credit notes, customer payments and refunds. |
| **Stay in touch with customers** | Manually email [estimates](docs/Envoi-des-devis.md) and [invoices](docs/Envoi-des-factures.md) through SMTP, with previews, confirmations and history; prepare [individual reminders](docs/Relances-clients.md) for overdue invoices. |
| **Prepare recurring invoices** | [Monthly, quarterly or annual schedules](docs/Factures-recurrentes.md), confirmed draft generation, pause controls and occurrence history. |
| **Track purchases** | Supplier bills, [available supplier credits](docs/Credits-fournisseurs-disponibles.md), [bill applications with dated releases](docs/Affectation-des-credits-fournisseurs.md), expenses, partial or full payments, and [searchable payment history with CSV export](docs/Recherche-des-paiements-fournisseurs.md); customers, suppliers and a products/services catalog. |
| **Organize transactions** | Import CSV/OFX statements and Stripe/PayPal transactions, match them to journal entries, preview categorization rules, group deposits and reconcile bank accounts. |
| **Manage taxes** | Dated tax codes and rates, GST/QST/HST calculations, consultation and confirmed import of [official CRA and Revenu Québec rates](docs/Sources-fiscales-officielles.md), with provenance. |
| **Understand your finances** | Balance sheet, income statement, general ledger, trial balance, aging reports, customer/supplier statements, monthly/quarterly/annual or custom tax summaries, comparisons and CSV exports; browser printing and PDF output. |
| **Work with your team** | Multiple companies, invitations, roles and [modular permissions](docs/Utilisateurs-et-permissions.md), two-factor authentication and an audit trail. |

The accounting system uses **double-entry bookkeeping**, exact amounts in cents or Decimal, and immutable posted entries corrected through reversals. Access is enforced in the application and database, with isolation between companies.

Direct bank feeds, inventory valuation and purchasing automation, payroll, multiple currencies, qualified signature integrations and scheduled execution of recurring invoices/reminders remain under development. Tax features do not file returns. [Detailed availability and limitations](docs/Fonctionnalites-et-limites.md).


### Move from QuickBooks

Import **customer, supplier, service/noninventory product and account lists** from QuickBooks Online or Desktop CSV exports. Review column mappings and every planned change before confirming. A reconciled cutover trial balance can post ordinary account adjustments; customer, supplier and tax control balances must already match Allumi’s native records. Download blank French/English CSV or TSV templates from the assistant, using your selected delimiter. Detailed history and native QuickBooks files are outside this import. [Migration guide](docs/Migration-QuickBooks.md).

![Blank QuickBooks migration templates — English, dark theme](docs/images/modele-migration-en-dark-desktop.png)
![Cutover balance preview — mobile](docs/images/soldes-bascule-quickbooks-mobile.png)

## Screenshots

### Your business at a glance

The dashboard brings your company’s indicators together. Activity-based navigation gives you access to sales, expenses, transactions and reports. Shown here in English with the dark theme.

![Allumi desktop dashboard in English with the dark theme](docs/images/dashboard-en-dark-desktop.png)

### Two languages, two themes

Choose your language and appearance in the header. Your preferences are saved in your browser. The same dashboard is shown below in French with the light theme.

![Allumi desktop dashboard in French with the light theme](docs/images/tableau-de-bord-desktop.png)

### What’s new, inside the app

Open **Versions and updates** to see new features, improvements, fixes and installation instructions for your installed server version, in French or English. Notes are bundled with Allumi and include links to guides. [Release notes guide](docs/Nouveautes-des-versions.md).

![In-app release notes in English with the dark theme](docs/images/nouveautes-versions-en-dark-desktop.png)

### Sales-tax reports for your reporting period

Choose monthly, quarterly or annual calendar periods, or enter custom dates for your filing schedule. The report and CSV use the same inclusive dates and recorded tax amounts. [Tax reporting guide](docs/Sommaire-des-taxes.md).

Compare posted sales taxes across two periods, with exact changes, separate settlements and ledger checks for each period. Export private aggregates or print a browser PDF. [Tax comparison guide](docs/Comparaison-des-taxes.md).

![Tax period comparison in English and dark theme](docs/images/taxes-comparatif-periodes-en-dark-desktop.png)

![Quarterly tax report in English with the dark theme](docs/images/taxes-periodes-trimestre-en-dark-desktop.png)

### Print supplier documents

Open an internal accounting copy of a posted or voided supplier bill or credit, then print or save it as PDF. Frozen supplier details and exact recorded amounts are included; private notes are excluded. [Printing guide](docs/Impression-des-achats.md).

![Supplier credit accounting copy in English with the dark theme](docs/images/achats-impression-credit-en-dark-desktop.png)

### Apply supplier credits

Apply available supplier credits to bills for the same supplier, with reviewed balances and dated releases. [Application guide](docs/Affectation-des-credits-fournisseurs.md).

![Supplier credit application in English with the dark theme](docs/images/affectation-credit-fournisseur-en-dark-desktop.png)

### Refunds received from suppliers

Record money already received against an available supplier credit, review its origins and reverse it on a chosen date. Supplier balances and historical reports stay aligned; taxes are preserved. [Supplier refund guide](docs/Remboursements-fournisseurs.md).

![Supplier refund in English with the dark theme](docs/images/remboursement-fournisseur-en-dark-desktop.png)

Export all filtered supplier refunds to CSV, including results beyond the displayed page. Exact amounts, original dates and current status are included; private notes are excluded. [Refund export guide](docs/Export-des-remboursements-fournisseurs.md).

![Supplier refund CSV filters in English with the dark theme](docs/images/export-remboursements-fournisseurs-en-dark-desktop.png)

Print a private accounting copy of a supplier refund, including the original amount, all credit origins and any reversal date. Save it as PDF with your browser, in English or French. [Refund printing guide](docs/Impression-des-remboursements-fournisseurs.md).

![Supplier refund accounting copy in English and dark theme](docs/images/impression-remboursement-fournisseur-en-dark-desktop.png)

Find authorized matches while typing in the header: up to eight suggestions, keyboard/touch navigation and full-search fallback. [Search suggestions guide](docs/Suggestions-de-recherche.md).

![Search suggestions in English with dark theme](docs/images/suggestions-recherche-en-dark-desktop.png)

### Import annual targets

Create a new budget from a UTF-8 CSV after reviewing every target locally. English/French file formats, exact cents, explicit confirmation, server validation and an atomic audit trail keep existing budgets independent. [Guide](https://github.com/Installation-04/Allumi/wiki/Import-CSV-des-budgets).

![Annual target import in English with dark theme](docs/images/import-budget-csv-en-dark-desktop.png)

[Mobile reference](docs/images/import-budget-csv-en-dark-mobile.png)

### Import monthly budget allocations

Review current and proposed amounts locally before replacing allocations for the accounts listed in a CSV. Annual targets and unlisted accounts stay intact; blank cells remove targets and explicit zeros stay defined. Exact cents, annual caps, stale-preview checks and atomic audit protect the import. [Guide](https://github.com/Installation-04/Allumi/wiki/Import-CSV-des-budgets-mensuels).

![Monthly import in English with dark theme](docs/images/import-budget-mensuel-en-dark-desktop.png)

[Mobile reference](docs/images/import-budget-mensuel-en-dark-mobile.png)

### Copy monthly budget allocations

Carry annual targets and their defined monthly amounts into an independent scenario or fiscal year. Review all twelve fiscal-period mappings before confirming; exact zeros and missing months stay distinct. Inactive exclusions are explicit, stale previews are refused, and no journal entries are copied. [Guide](https://github.com/Installation-04/Allumi/wiki/Duplication-des-budgets-mensuels).

![Monthly budget copy in English with dark theme](docs/images/duplication-budget-mensuel-en-dark-desktop.png)

[Mobile reference](docs/images/duplication-budget-mensuel-en-dark-mobile.png)

### Due-date cash forecast

Project cash over 7, 30, 60 or 90 days from posted bank/cash balances and open invoice/bill due dates. Review overdue carry-forwards, negative balances, exclusions and control differences before using the results. Read-only, with a private bilingual CSV; no automatic payments or manual scenarios. [Guide](https://github.com/Installation-04/Allumi/wiki/Previsions-de-tresorerie).

![Cash flow forecast in English with dark theme](docs/images/previsions-tresorerie-en-dark-desktop.png)

[Mobile reference](docs/images/previsions-tresorerie-en-dark-mobile.png)

Print the complete forecast or save a PDF with all due items, assumptions and controls, including rows beyond the first page. Landscape paper stays light from either theme.

![Complete cash forecast print view](docs/images/previsions-tresorerie-impression-en-dark-desktop.png)

[Mobile print view](docs/images/previsions-tresorerie-impression-en-dark-mobile.png)

Simulate additional customer and supplier delays of 0, 7, 14 or 30 calendar days. Compare the same snapshot with the due-date baseline; amounts shifted beyond the horizon stay visible. Assumptions follow CSV and PDF exports, with no accounting writes or saved scenarios.

![Settlement assumptions in English dark theme](docs/images/previsions-tresorerie-delais-en-dark-desktop.png)

[Mobile comparison](docs/images/previsions-tresorerie-delais-en-dark-mobile.png)

Save up to 20 named **forecast configurations** per company: horizon and settlement delays, shared with authorized readers and recalculated at the displayed reference date. Creation/deletion requires Accounting write access and Sales read access. No amounts or accounting snapshots are stored. [Guide](https://github.com/Installation-04/Allumi/wiki/Configurations-de-prevision).

![Saved forecast configurations](docs/images/configurations-prevision-en-dark-desktop.png)

[Mobile configurations](docs/images/configurations-prevision-en-dark-mobile.png)

Annual and monthly budgets offer **complete print/PDF copies** with targets, posted actuals, differences and coverage warnings. Monthly copies retain the fiscal period and annual allocation status. Landscape paper stays light from dark/mobile views. [Guide](https://github.com/Installation-04/Allumi/wiki/Impression-des-budgets).

![Budget print copy excerpt](docs/images/budget-mensuel-impression-en-dark-desktop.png)

[Mobile print controls](docs/images/budget-mensuel-impression-en-dark-mobile.png)

Record business and personal trips in a **shared mileage log**: vehicle, purpose, exact kilometre distances, filters, totals and complete CSV. Accounting permissions control access; edits use revisions and deletions are confirmed and audited. [Guide](https://github.com/Installation-04/Allumi/wiki/Carnet-de-kilometrage).

![Mileage log](docs/images/kilometrage-en-dark-desktop.png)

[Mobile reference](docs/images/kilometrage-en-dark-mobile.png)

Print or save a complete **mileage log PDF** with the same filters, exact totals and Accounting read permissions. Includes every matching trip up to 1,000, even from page 2; clear landscape paper from either theme. [Guide](https://github.com/Installation-04/Allumi/wiki/Impression-du-kilometrage).

![Mileage print copy](docs/images/kilometrage-impression-en-dark-desktop.png)

[Mobile print reference](docs/images/kilometrage-impression-en-dark-mobile.png)

Create **contracts with long terms and reusable hourly rates**, publish private client links, and record explicit document views and typed signatures with consent, timestamps and content fingerprints. Share existing estimates/invoices; invoice public notes stay visible and internal estimate notes stay private. No automatic payment or accounting posting. [Guide](https://github.com/Installation-04/Allumi/wiki/Contrats-et-signatures).

![Contract editor in English dark theme](docs/images/contrats-editeur-en-dark-desktop.png)

[Mobile editor](docs/images/contrats-editeur-en-dark-mobile.png) · [Client signature form](docs/images/contrats-portail-mobile.png) · [Signature evidence](docs/images/contrats-signature-en-dark-desktop.png)

Contract tracking combines type, viewing/signing and link-availability filters. Publication, opening, signature and expiry dates are visible; signed evidence remains available after a link expires. New sends are blocked when the source is cancelled. [Guide](https://github.com/Installation-04/Allumi/wiki/Suivi-des-contrats).

![Contract tracking in English, dark theme](docs/images/contrats-suivi-en-dark-desktop.png)

<img src="docs/images/contrats-suivi-en-dark-mobile.png" alt="Contract tracking on mobile" width="412">

Reuse an existing contract as an independent draft: review the client, terms, language and hourly rate before saving. Signatures, private links and deliveries are never copied. [Guide](https://github.com/Installation-04/Allumi/wiki/Duplication-des-contrats).

![Contract copy in English and dark theme](docs/images/contrats-copie-en-dark-desktop.png)

<img src="docs/images/contrats-copie-en-dark-mobile.png" alt="Contract copy on mobile" width="412">

Export all filtered tracking results to CSV (up to 5,000 documents) and delete unused drafts with confirmation. Published documents and signed evidence stay protected. [Guide](https://github.com/Installation-04/Allumi/wiki/Export-et-nettoyage-des-contrats).

![Contract tracking export](docs/images/contrats-export-desktop.png)

<img src="docs/images/contrats-nettoyage-en-dark-mobile.png" alt="Confirmed draft cleanup on mobile" width="412">

Download a confidential [document evidence package](docs/Dossier-de-preuve-des-documents.md) containing the frozen publication, its checked SHA-256 and any declared signature. Available after link expiration or revocation; excludes private links. The file is not digitally sealed and does not verify the signer’s identity.

![Document evidence package](docs/images/contrats-preuve-desktop.png)

<img src="docs/images/contrats-preuve-mobile.png" alt="Document evidence package, mobile" width="412">

Optionally [choose an existing client](docs/Choisir-un-client-pour-un-contrat.md) when creating, copying or editing a contract draft. Search active clients, review the copied name/email, and keep your terms, hourly rate and document language. Requires Sales write and Contacts read; manual entry remains available.

![Existing client selection](docs/images/contrats-client-desktop.png)

<img src="docs/images/contrats-client-mobile.png" alt="Existing client selection, mobile" width="412">

Find [contracts and client links](docs/Recherche-des-contrats.md) in global search and header suggestions by title, client name or full Allumi reference. Filter by document stage and Toronto creation date; open the authorized internal page even after link expiry/revocation. Contents, signer details and private links stay outside search metadata.

![Client-document global search](docs/images/recherche-contrats-desktop.png)

<img src="docs/images/recherche-contrats-mobile.png" alt="Client-document global search, mobile" width="412">

[Printable document copies](docs/Copie-imprimable-des-documents.md) preserve published content and declared signatures in a self-contained HTML download. Read offline or print to PDF in your browser; sales permissions and publication integrity are checked.

![Printable client-document copy](docs/images/copie-imprimable-contrats-desktop.png)

<img src="docs/images/copie-imprimable-contrats-mobile.png" alt="Printable client-document copy, mobile" width="412">

[Review signed estimates](docs/Acceptation-des-soumissions-signees.md) and explicitly confirm internal acceptance, with current-state and integrity checks and an audited proof reference. Invoice conversion remains a separate step.

![Signed estimate review](docs/images/revue-soumission-signee-desktop.png)

<img src="docs/images/revue-soumission-signee-mobile.png" alt="Signed estimate review, mobile" width="412">

[Clients can keep a signed copy](docs/Copie-client-du-document-signe.md) from their active private link, then read it offline or print to PDF. Integrity and link availability are checked for every download.

![Signed client copy](docs/images/copie-client-signee-desktop.png)

<img src="docs/images/copie-client-signee-mobile.png" alt="Signed client copy, mobile" width="412">

[Track declared work time](docs/Carnet-de-temps.md) by project label and person, with exact billable/non-billable minutes, revisions, audit and full filtered CSV. Billing and payroll remain separate.

![Time log](docs/images/carnet-temps-desktop.png)

<img src="docs/images/carnet-temps-mobile.png" alt="Time log, mobile" width="412">

[Print a complete time-log copy](docs/Impression-du-temps.md) across all filtered pages, with exact durations and internal notes, up to 1,000 entries. Use the browser to print or save a landscape PDF.

![Time print copy](docs/images/impression-temps-desktop.png)

<img src="docs/images/impression-temps-mobile.png" alt="Time print copy, mobile" width="412">

[Organize projects and their time](docs/Projets-et-heures-liees.md) with stable codes, optional customer links, archiving and explicit time attachment. Existing time labels stay unchanged.

![Customer-linked project](docs/images/projets-lies-desktop.png)

<img src="docs/images/projets-lies-mobile.png" alt="Project details, mobile" width="412">

[Review posted project contribution](docs/Contribution-financiere-des-projets.md) by period. Explicit, audited classification of whole journal entries; reversals follow their original at their own date. Complete CSV and print copies, without changing the ledger. Current classification; time costs and full project profitability remain separate.

![Posted project contribution](docs/images/contribution-projets-desktop.png)

<img src="docs/images/contribution-projets-mobile.png" alt="Project contribution, mobile" width="412">

[Classify directly from a journal entry](docs/Classement-des-projets-depuis-le-journal.md): review the current project, choose an active destination by code, confirm a reassignment or detach. Reversals lead back to their original entry; no number to copy.

![Journal project classification](docs/images/classement-journal-desktop.png)

<img src="docs/images/classement-journal-mobile.png" alt="Journal project classification, mobile" width="412">

[Set project budgets and compare actuals](docs/Budgets-des-projets.md): optional revenue/expense targets for a fixed period, explicit zero versus undefined, classified actuals through today and neutral variances. Complete summary CSV and browser print/PDF, without prorating targets or valuing time.

![Project budget comparison](docs/images/budgets-projet-desktop.png)

<img src="docs/images/budgets-projet-mobile.png" alt="Project budget, mobile" width="412">

### Monthly budgets

Allocate annual revenue and expense targets across the twelve fiscal periods, propose an exact equal split, and compare each period with posted actuals. Missing targets differ from zero; the annual cap, revisions and permissions protect changes. Export a private CSV in English or French. [Guide](https://github.com/Installation-04/Allumi/wiki/Budgets-mensuels).

![Monthly budget in English with dark theme](docs/images/budget-mensuel-en-dark-desktop.png)

[Mobile reference](docs/images/budget-mensuel-en-dark-mobile.png) · [Allocation editor](docs/images/repartition-mensuelle-desktop.png)

### Reuse a budget

Duplicate annual targets into a new scenario or fiscal year after reviewing the source. Inactive targets require explicit exclusion; stale previews are refused. The source stays independent and no journal entries are created. [Guide](https://github.com/Installation-04/Allumi/wiki/Duplication-des-budgets).

![Budget copy preview in English with dark theme](docs/images/duplication-budget-en-dark-desktop.png)

[Mobile reference](docs/images/duplication-budget-en-dark-mobile.png)

### Annual budgets

Create fiscal-year scenarios, set revenue and expense targets, and compare them with posted actuals. Missing targets remain visible; concurrent changes are refused. Export exact CSV in English or French. Annual totals include all dated entries in the fiscal year; monthly forecasting is not included. [Guide](https://github.com/Installation-04/Allumi/wiki/Budgets-annuels).

![Annual budget in English with dark theme](docs/images/budgets-annuels-en-dark-desktop.png)

[Mobile reference](docs/images/budgets-annuels-en-dark-mobile.png)


Find 13 existing financial report forms by French/English names and explicit synonyms, with destinations filtered by your permissions. [Report search guide](docs/Recherche-des-rapports.md).

![Report search in English with dark theme](docs/images/recherche-rapports-en-dark-desktop.png)

Search imported CAD bank transactions by statement description/payee, date, current state and exact net amount. Signed amounts and direct detail links are preserved. [Bank search guide](docs/Recherche-bancaire.md).

![Bank search in English with dark theme](docs/images/recherche-bancaire-en-dark-desktop.png)

Compare existing imported or manually configured tax codes with official standard rates for a province and date. Review exact component differences and dated coverage in a read-only view. [Official-rate comparison guide](docs/Comparaison-des-codes-fiscaux.md).

![Official-rate comparison in English with dark theme](docs/images/comparaison-code-fiscal-en-dark-desktop.png)

Find ledger accounts in either language and open their history, including inactive accounts. Search manual/opening entries and reversals by journal number, date and exact total debits, without searching private notes. [Accounting search guide](docs/Recherche-comptable.md).

![Accounting search in English with dark theme](docs/images/recherche-comptable-ecriture-en-dark-desktop.png)

### Supplier payment history

Find payments by supplier, number or reference, narrow the dates and status, and export all matching results to CSV. [Payment history guide](docs/Recherche-des-paiements-fournisseurs.md).

![Supplier payment filters and CSV export in English with the dark theme](docs/images/decaissements-recherche-en-dark-desktop.png)

### On your phone, too

<table>
  <tr>
    <td align="center"><strong>Dashboard · French, light</strong></td>
    <td align="center"><strong>Contacts · English, dark</strong></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/tableau-de-bord-mobile.png" alt="Allumi mobile dashboard in French with the light theme" width="280"></td>
    <td align="center"><img src="docs/images/contacts-en-dark-mobile.png" alt="Allumi mobile contacts in English with the dark theme" width="280"></td>
  </tr>
</table>

Real application screenshots using fictional data; mobile views are emulated in Chromium. [Explore the full screenshot gallery in the wiki](https://github.com/Installation-04/Allumi/wiki/References-visuelles).

### Planned and actual project time

[Compare project time targets and actuals](docs/Objectifs-de-temps-des-projets.md): exact billable/non-billable durations, blank versus zero, linked entries through today, private CSV and browser print/PDF. Targets share the scenario revision without changing monetary values.

![Project time comparison](docs/images/budget-temps-en-dark-desktop.png)

<img src="docs/images/budget-temps-en-dark-mobile.png" alt="Project time on mobile" width="412">

### Indicative billable time value

[Set a reference rate and estimate billable time value](docs/Tarif-et-valeur-indicative-des-heures.md): optional CAD hourly rate, exact minute-based rounding, planned/actual estimates, private CSV and browser print/PDF. This is a pretax planning estimate, without an invoice or unbilled-time status.

![Indicative time value](docs/images/valeur-heures-en-dark-desktop.png)

<img src="docs/images/valeur-heures-en-dark-mobile.png" alt="Indicative time value on mobile" width="412">

## Choose how you connect

| Access | How to use it |
| --- | --- |
| **Web browser** | Open your server URL on a desktop, tablet or phone. |
| **Windows x64** | Download the `.exe` installer from [Releases](https://github.com/Installation-04/Allumi/releases), then connect the client to your server. [Windows guide](docs/Client-Windows.md). |
| **iPhone / iPad** | In Safari, choose **Share → Add to Home Screen**, then open Allumi from its icon. [iOS guide](docs/Application-mobile.md). |
| **Docker server** | Deploy the Linux AMD64/ARM64 images on your own infrastructure. [Docker guide](docs/Installation-Docker.md). |

The Windows client and home-screen web app require a connection to the server; they are not offline accounting applications.

## Run your instance

Authorized operators can view the installed version and request a server update from the administration pages, confirming the backup and service interruption first. The installer enables the web update agent by default on compatible Linux hosts when run as root with Python 3 and active systemd. For existing installations, follow the [update guide](docs/Mise-a-jour.md).

Encrypted backups, restoration, operation logs and administration roles are covered in the wiki. Server and Windows client updates are separate; the browser and iOS web app follow the server version.

[Server administration](docs/Administration-serveur.md) · [Backup and restore](docs/Sauvegardes.md) · [Security](SECURITY.md)

### Time invoice tax preview

[Preview selected time with invoice taxes](docs/Apercu-de-facture-des-heures.md): explicitly select linked billable entries, confirm the CAD hourly rate, revenue account and tax code, and review an exact preview using the invoice tax engine. No draft or time reservation is created; entries may already have been invoiced.

![Time invoice tax preview](docs/images/apercu-facture-heures-en-dark-desktop.png)

<img src="docs/images/apercu-facture-heures-en-dark-mobile.png" alt="Time invoice tax preview" width="412">

### Create a draft from selected time

[Confirm a time invoice preview](docs/Brouillons-de-factures-depuis-les-heures.md) to create one draft and atomically reserve its entries. The line stays fixed; deleting the draft releases time while preserving history. Posting or voiding retains reservations. No accounting entry is created before posting.

![Create a draft from selected time](docs/images/heures-brouillon-en-dark-desktop.png)

<img src="docs/images/heures-brouillon-en-dark-mobile.png" alt="Create a draft from selected time" width="412">

### See reserved time without invoice access

[Recognize reserved time in the log](docs/Heures-reservees-dans-le-carnet.md), including with Accounting read and no Sales access. Reserved entries hide edit/delete controls and outdated forms receive a clear refusal. No invoice details are exposed; duration totals, CSV and print formats are preserved.

![See reserved time without invoice access](docs/images/temps-reserves-en-dark-desktop.png)

<img src="docs/images/temps-reserves-en-dark-mobile.png" alt="See reserved time without invoice access" width="412">

## Documentation and contributing

Most detailed guides are currently in French; the app interface supports both English and French. A [French version of this page](README.fr.md) is also available.

- **Get started:** [user guide](docs/Guide-utilisateur.md), [GitHub wiki](https://github.com/Installation-04/Allumi/wiki), [FAQ](docs/FAQ.md) and [English language and appearance guide](docs/Appearance-and-language.md).
- **Install and configure:** [Docker](docs/Installation-Docker.md), [Proxmox](docs/Proxmox.md), [configuration](docs/Configuration.md) and [troubleshooting](docs/Depannage.md).
- **Develop and contribute:** [local development](docs/Developpement-local.md), [cloud environment](docs/Developpement-cloud.md), [architecture](docs/Architecture.md) and [contribution guide](CONTRIBUTING.md).
- **Follow the project:** [versions and changelog](CHANGELOG.md), [public roadmap](docs/Feuille-de-route.md) and [issue tracker](https://github.com/Installation-04/Allumi/issues).

Source documentation and screenshots live in [`docs/`](docs/). Suggestions, fixes, translations and testing feedback are welcome.

## License

Allumi is released under the [MIT license](LICENSE). It does not replace professional accounting or tax advice; check the rules and rates that apply to your situation.

### Time invoices and project financials

Posting a time-derived invoice assigns its journal to the original active project. Project reports and budgets include the posted revenue; reversals follow the original classification. [Guide](docs/Factures-de-temps-et-projets.md).

![Time invoices and project financials](docs/images/facture-temps-projet-desktop.png)

<img src="docs/images/facture-temps-projet-mobile.png" alt="Time invoices and project financials — mobile" width="412">

### Time invoice credits in project reports

New credits for time-derived invoices copy the invoice’s current project classification on posting, then keep their own classification. Partial credits and their reversals update project reports and budget actuals. [Guide](docs/Avoirs-des-factures-de-temps-et-projets.md).

![Time invoice credits in project reports](docs/images/avoir-temps-projet-desktop.png)

<img src="docs/images/avoir-temps-projet-mobile.png" alt="Time invoice credits in project reports — mobile" width="412">

### Physical inventory tracking

Opt in per catalogue item, record exact receipts/issues and reverse mistakes without rewriting history. Available quantities, paged movements and complete CSV exports use Catalogue permissions. No automatic invoice movements or accounting valuation. [Guide](docs/Registre-physique-des-stocks.md).

![Physical inventory tracking](docs/images/stock-register-desktop.png)

<img src="docs/images/stock-register-mobile.png" alt="Physical inventory tracking — mobile" width="412">


### Stock thresholds and watchlist

Set optional minimum thresholds with a live preview and explicit confirmation. Zero and no threshold are distinct. Filter active items at or below their threshold and export the complete filtered list (up to 1,000 items). Changes are revisioned and audited; physical quantities remain independent of accounting. No notifications or purchasing automation.

[Threshold guide](docs/Seuils-et-surveillance-des-stocks.md)

![Stock watchlist](docs/images/stock-threshold-desktop.png)

<img src="docs/images/stock-threshold-en-dark-mobile.png" alt="Stock watchlist on mobile in English and dark theme" width="412">


### Supplier order preview

Prepare a private CAD supplier proposal with up to 50 lines, explicit purchase prices, exact quantities and effective tax rates. Print or export the full preview; edits require recalculation. Copies are marked **not saved and not sent**. No stored order, order number, bill, stock receipt or journal entry is created.

[Preview guide](docs/Apercu-de-commande-fournisseur.md)

![Supplier proposal preview](docs/images/commande-fournisseur-apercu-en-dark-desktop.png)

<img src="docs/images/commande-fournisseur-apercu-en-dark-mobile.png" alt="Supplier order preview on mobile" width="412">


### Saved supplier orders

Save and edit drafts, review an exact fiscal preview, then confirm a frozen document with a unique PO number. Cancel or discard with a reason while retaining history. Admins explicitly enable order permissions; buyers need Contacts, Catalogue and Taxes read access, without Accounting access. Print or export the numbered document. Receiving, billing and accounting remain separate.

[Supplier order guide](docs/Commandes-fournisseurs.md)

![Confirmed supplier order](docs/images/commandes-fournisseurs-en-dark-desktop.png)

<img src="docs/images/commandes-fournisseurs-en-dark-mobile.png" alt="Confirmed supplier order on mobile" width="412">

## Operational permission templates

Start member access or invitations from editable Catalogue/stock edit, view-only or Buyer templates. Review and save the fields; catalogue operators need no financial access, and existing accounting/tax defaults stay protected. Server delegations remain separate.

[Permission templates guide](docs/Profils-operationnels.md)

![Operational permissions](docs/images/profils-operationnels-desktop.png)

<img src="docs/images/profils-operationnels-mobile.png" alt="Permission templates on mobile" width="412">

## Partial supplier order receiving

Receive a tracked order line after a signed preview, with exact received/remaining quantities and one linked stock movement. Correct it with an immutable linked inverse, then print or export its complete private history. Accounting, inventory valuation and supplier bills stay separate.

[Receiving guide](docs/Receptions-de-commandes-fournisseurs.md)

![Linked order receipts](docs/images/receptions-commandes-en-dark-desktop.png)

<img src="docs/images/receptions-commandes-en-dark-mobile.png" alt="Order receipts on mobile" width="412">
