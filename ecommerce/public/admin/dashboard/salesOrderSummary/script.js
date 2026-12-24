// Sales Order Summary dashboard.
// All filtering, sorting and totals come from get_sale_order_summary in PostgreSQL.
// This file only sends the filter values and displays the rows exactly as returned.
const COLUMN_COUNT = 14;

document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

  // Redirect non-admins away (the database also refuses non-admins)
  if (!token || parseInt(role) !== 1) {
    window.location.href = "/auth/login";
    return;
  }

  const username = localStorage.getItem("username") || "Admin";
  document.getElementById("navUsername").textContent = username;

  // Dates start empty, which means "all dates"
  document.getElementById("startDate").value = "";
  document.getElementById("endDate").value = "";

  loadSummary();
});

async function loadSummary() {
  const token = localStorage.getItem("token");
  const msgEl = document.getElementById("message");
  msgEl.className = "message hidden";

  // Send every filter as it is; empty means "no filter".
  // get_sale_order_summary validates them (e.g. start date after end date).
  const params = new URLSearchParams({
    startDate: document.getElementById("startDate").value,
    endDate: document.getElementById("endDate").value,
    productType: document.getElementById("productCategory").value,
    gender: document.getElementById("genderFilter").value,
    status: document.getElementById("statusFilter").value,
    ageGroup: document.getElementById("ageGroupFilter").value,
    sortBy: document.getElementById("sortBy").value,
  });

  showLoadingRows();

  try {
    const res = await fetch(`/api/admin/dashboard/salesOrderSummary?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();

    if (res.status === 401) {
      logout();
      return;
    }

    if (data.success) {
      renderTable(data.data);
      updateStatCards(data.data);
    } else {
      showMessage(msgEl, data.message || "Failed to load data.", "error");
      clearTable();
    }
  } catch (err) {
    console.error(err);
    showMessage(msgEl, "Server error. Please try again.", "error");
    clearTable();
  }
}

function renderTable(rows) {
  const tbody = document.getElementById("summaryTableBody");
  const countEl = document.getElementById("resultCount");

  countEl.textContent = `${rows.length} record${rows.length !== 1 ? "s" : ""} found`;

  if (rows.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="${COLUMN_COUNT}" class="table-placeholder">
          <div class="placeholder-content">
            <div class="placeholder-icon">🔍</div>
            <p>No records match your filter criteria.</p>
          </div>
        </td>
      </tr>`;
    return;
  }

  const statusClass = {
    COMPLETED: "status-completed",
    PACKING: "status-packing",
    CANCELLED: "status-cancelled",
  };

  tbody.innerHTML = rows
    .map(
      (row) => `
      <tr>
        <td><strong>#${escapeHtml(row.orderId)}</strong></td>
        <td class="nowrap">${escapeHtml(row.orderDate)}</td>
        <td>${escapeHtml(row.customerName)}</td>
        <td>${escapeHtml(row.gender)}</td>
        <td>${escapeHtml(row.ageGroup)}</td>
        <td>${escapeHtml(row.productName)}</td>
        <td><span class="status-badge category-badge">${escapeHtml(row.productType)}</span></td>
        <td class="num">${escapeHtml(row.quantity)}</td>
        <td class="num">S$${escapeHtml(row.unitPrice)}</td>
        <td class="num"><strong>S$${escapeHtml(row.totalAmount)}</strong></td>
        <td><span class="status-badge ${statusClass[row.status] || ""}">${escapeHtml(row.status)}</span></td>
        <td class="num summary-col">${escapeHtml(row.customerOrderCount)}</td>
        <td class="num summary-col">S$${escapeHtml(row.customerTotalSpending)}</td>
        <td class="num summary-col">${escapeHtml(row.productUnitsSold)}</td>
      </tr>`
    )
    .join("");
}

// The four totals are worked out by get_sale_order_summary and are the same
// on every row, so the cards just show the values from the first row.
function updateStatCards(rows) {
  const totals = rows[0] || {
    totalOrders: 0,
    totalRevenue: "0.00",
    totalCustomers: 0,
    avgOrderValue: "0.00",
  };

  document.getElementById("statTotalOrders").textContent = totals.totalOrders;
  document.getElementById("statTotalRevenue").textContent = `S$${totals.totalRevenue}`;
  document.getElementById("statTotalCustomers").textContent = totals.totalCustomers;
  document.getElementById("statAvgOrder").textContent = `S$${totals.avgOrderValue}`;
}

function showLoadingRows() {
  const tbody = document.getElementById("summaryTableBody");
  document.getElementById("resultCount").textContent = "Loading...";

  tbody.innerHTML = Array(6)
    .fill(0)
    .map(
      () => `
      <tr class="loading-row">
        ${Array(COLUMN_COUNT).fill('<td><div class="loading-cell"></div></td>').join("")}
      </tr>`
    )
    .join("");
}

function clearTable() {
  const tbody = document.getElementById("summaryTableBody");
  const countEl = document.getElementById("resultCount");
  countEl.textContent = "No data loaded";
  tbody.innerHTML = `
    <tr>
      <td colspan="${COLUMN_COUNT}" class="table-placeholder">
        <div class="placeholder-content">
          <div class="placeholder-icon">📊</div>
          <p>Use the filters above and click <strong>Search</strong> to load data.</p>
        </div>
      </td>
    </tr>`;

  // Reset stat cards
  ["statTotalOrders", "statTotalRevenue", "statTotalCustomers", "statAvgOrder"].forEach((id) => {
    document.getElementById(id).textContent = "–";
  });
}

function resetFilters() {
  document.getElementById("startDate").value = "";
  document.getElementById("endDate").value = "";
  document.getElementById("productCategory").value = "";
  document.getElementById("sortBy").value = "order_date";
  document.getElementById("genderFilter").value = "";
  document.getElementById("ageGroupFilter").value = "";
  document.getElementById("statusFilter").value = "";

  document.getElementById("message").className = "message hidden";
  loadSummary();
}

// Downloads exactly what the table shows (header + current rows) as a CSV file
function exportCSV() {
  const msgEl = document.getElementById("message");
  const table = document.getElementById("summaryTable");
  const dataRows = table.querySelectorAll("tbody tr:not(.loading-row)");

  if (dataRows.length === 0 || table.querySelector("tbody .table-placeholder")) {
    showMessage(msgEl, "No data to export. Please search first.", "error");
    return;
  }

  const csvLines = [];
  table.querySelectorAll("tr").forEach((tr) => {
    const cells = Array.from(tr.querySelectorAll("th, td")).map((cell) => {
      const text = cell.textContent.trim().replace(/\s+/g, " ");
      return `"${text.replace(/"/g, '""')}"`;
    });
    csvLines.push(cells.join(","));
  });

  const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "sales_order_summary.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

function escapeHtml(value) {
  if (value === null || value === undefined) return "–";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showMessage(el, msg, type) {
  el.textContent = msg;
  el.className = `message ${type}`;
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
