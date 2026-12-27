
// ============================================
// FINTRACK - EXPENSE TRACKER
// Frontend JavaScript + Render Backend API
// ============================================

const API_URL = 'https://expense-tracker-jvvj.onrender.com';

// DOM ELEMENTS
const form = document.getElementById('expense-form');
const nameInput = document.getElementById('expense-name');
const amountInput = document.getElementById('expense-amount');
const categoryInput = document.getElementById('expense-category');
const expenseList = document.getElementById('expense-list');
const totalAmount = document.getElementById('total-amount');

const ctx = document.getElementById('expense-chart').getContext('2d');

// STATE
let expenses = [];
let total = 0;
let searchTerm = '';
let selectedCategory = 'All';

// CATEGORY COLORS
const categoryColors = {
    Food: '#00e5ff',
    Travel: '#9b5cff',
    Shopping: '#00f5a0',
    Other: '#ffb84d'
};

const categoryIcons = {
    Food: '🍔',
    Travel: '🚗',
    Shopping: '🛍️',
    Other: '📦'
};

// CURRENCY FORMATTER
const currencyFormatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2
});

function formatCurrency(amount) {
    return currencyFormatter.format(Number(amount) || 0);
}

// ============================================
// CHART CONFIGURATION
// ============================================

const centerTextPlugin = {
    id: 'centerText',

    afterDraw(chart) {
        const { ctx, chartArea } = chart;

        if (!chartArea) return;

        const centerX = (chartArea.left + chartArea.right) / 2;
        const centerY = (chartArea.top + chartArea.bottom) / 2;

        ctx.save();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.font = '12px Inter';
        ctx.fillStyle = '#8995b5';
        ctx.fillText('TOTAL SPENT', centerX, centerY - 12);

        ctx.font = 'bold 17px Inter';
        ctx.fillStyle = '#f1f5ff';
        ctx.fillText(
            formatCurrency(total),
            centerX,
            centerY + 13
        );

        ctx.restore();
    }
};

let expenseChart = new Chart(ctx, {
    type: 'doughnut',

    data: {
        labels: [],
        datasets: [{
            data: [],
            backgroundColor: [],
            borderColor: '#11182d',
            borderWidth: 4,
            hoverOffset: 12,
            borderRadius: 5
        }]
    },

    plugins: [centerTextPlugin],

    options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',

        animation: {
            animateRotate: true,
            animateScale: true,
            duration: 1000
        },

        plugins: {
            legend: {
                position: 'bottom',

                labels: {
                    color: '#aab5d0',
                    padding: 20,
                    usePointStyle: true,
                    pointStyle: 'circle',
                    font: {
                        family: 'Inter',
                        size: 11
                    }
                }
            },

            tooltip: {
                backgroundColor: '#11182d',
                titleColor: '#00e5ff',
                bodyColor: '#ffffff',
                padding: 13,
                borderColor: 'rgba(0,229,255,0.3)',
                borderWidth: 1,

                callbacks: {
                    label: function(context) {
                        return ' ' + formatCurrency(context.raw);
                    }
                }
            }
        }
    }
});

// ============================================
// API HELPER
// ============================================

async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API_URL}${endpoint}`, options);

    if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
    }

    if (response.status === 204) {
        return null;
    }

    return response.json();
}

// ============================================
// INITIALIZE SEARCH AND FILTER
// ============================================

function setupTransactionControls() {

    const toolbar = document.createElement('div');
    toolbar.className = 'transaction-toolbar';

    const searchWrapper = document.createElement('div');
    searchWrapper.className = 'transaction-search';

    const searchIcon = document.createElement('i');
    searchIcon.className = 'fa-solid fa-magnifying-glass';

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.placeholder = 'Search transactions...';
    searchInput.setAttribute('aria-label', 'Search transactions');

    searchInput.addEventListener('input', function() {
        searchTerm = this.value.trim().toLowerCase();
        renderExpenses();
    });

    searchWrapper.append(searchIcon, searchInput);

    const filterWrapper = document.createElement('div');
    filterWrapper.className = 'transaction-filter';

    const filterSelect = document.createElement('select');
    filterSelect.setAttribute('aria-label', 'Filter by category');

    ['All', 'Food', 'Travel', 'Shopping', 'Other'].forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        option.textContent = category === 'All' ? 'All Categories' : category;
        filterSelect.appendChild(option);
    });

    filterSelect.addEventListener('change', function() {
        selectedCategory = this.value;
        renderExpenses();
    });

    filterWrapper.appendChild(filterSelect);

    toolbar.append(searchWrapper, filterWrapper);

    expenseList.parentElement.insertBefore(toolbar, expenseList);
}

// ============================================
// LOAD EXPENSES FROM BACKEND
// ============================================

async function loadExpenses() {

    expenseList.innerHTML = '';

    const loadingItem = document.createElement('li');
    loadingItem.textContent = 'Loading transactions...';
    expenseList.appendChild(loadingItem);

    try {
        const data = await apiRequest('/expenses');

        if (!Array.isArray(data)) {
            throw new Error('Invalid expense data received.');
        }

        expenses = data;

        updateTotal();
        updateCategoryCount();
        renderExpenses();
        updateChart();

    } catch (error) {
        console.error('Error loading expenses:', error);

        expenseList.innerHTML = '';

        const errorItem = document.createElement('li');
        errorItem.textContent = 'Unable to load expenses. Please refresh and try again.';
        expenseList.appendChild(errorItem);
    }
}

// ============================================
// UPDATE TOTAL EXPENSES
// ============================================

function updateTotal() {

    total = expenses.reduce(function(sum, expense) {
        return sum + (Number(expense.amount) || 0);
    }, 0);

    totalAmount.textContent = total.toFixed(2);

    // Update the chart's center text
    if (expenseChart) {
        expenseChart.update('none');
    }
}

// ============================================
// UPDATE CATEGORY COUNT
// ============================================

function updateCategoryCount() {

    const categories = new Set(
        expenses.map(expense => expense.category)
    );

    const categoryCard = document.querySelector(
        '.summary-card:nth-child(2) h2'
    );

    if (categoryCard) {
        categoryCard.textContent = String(categories.size).padStart(2, '0');
    }
}

// ============================================
// RENDER TRANSACTIONS
// ============================================

function renderExpenses() {

    expenseList.innerHTML = '';

    const filteredExpenses = expenses.filter(function(expense) {

        const matchesSearch = String(expense.name)
            .toLowerCase()
            .includes(searchTerm);

        const matchesCategory =
            selectedCategory === 'All' ||
            expense.category === selectedCategory;

        return matchesSearch && matchesCategory;
    });

    if (filteredExpenses.length === 0) {

        const emptyItem = document.createElement('li');

        emptyItem.textContent = expenses.length === 0
            ? 'No transactions yet. Add your first expense!'
            : 'No matching transactions found.';

        expenseList.appendChild(emptyItem);
        return;
    }

    filteredExpenses.forEach(function(expense) {

        const li = document.createElement('li');

        const details = document.createElement('div');
        details.className = 'transaction-details';

        const name = document.createElement('strong');
        name.textContent = expense.name;

        const category = document.createElement('small');
        category.textContent =
            `${categoryIcons[expense.category] || '📌'} ${expense.category}`;

        details.append(name, category);

        const rightSection = document.createElement('div');
        rightSection.className = 'transaction-right';

        const amount = document.createElement('strong');
        amount.className = 'transaction-amount';
        amount.textContent = formatCurrency(expense.amount);

        const deleteButton = document.createElement('button');
        deleteButton.className = 'delete-btn';
        deleteButton.textContent = 'Delete';
        deleteButton.dataset.id = expense.id;
        deleteButton.setAttribute(
            'aria-label',
            `Delete ${expense.name}`
        );

        rightSection.append(amount, deleteButton);

        li.append(details, rightSection);

        expenseList.appendChild(li);
    });
}

// ============================================
// UPDATE ANALYTICS CHART
// ============================================

function updateChart() {

    const categoryTotals = {};

    expenses.forEach(function(expense) {

        const category = expense.category;
        const amount = Number(expense.amount) || 0;

        categoryTotals[category] =
            (categoryTotals[category] || 0) + amount;
    });

    const labels = Object.keys(categoryTotals);
    const values = Object.values(categoryTotals);

    const colors = labels.map(function(category) {
        return categoryColors[category] || '#8995b5';
    });

    expenseChart.data.labels = labels;
    expenseChart.data.datasets[0].data = values;
    expenseChart.data.datasets[0].backgroundColor = colors;

    expenseChart.update();
}

// ============================================
// ADD NEW EXPENSE
// ============================================

form.addEventListener('submit', async function(event) {

    event.preventDefault();

    const name = nameInput.value.trim();
    const amount = Number(amountInput.value);
    const category = categoryInput.value;

    if (!name || !Number.isFinite(amount) || amount <= 0) {
        alert('Please enter a valid expense name and amount.');
        return;
    }

    const submitButton = form.querySelector('button[type="submit"]');

    submitButton.disabled = true;
    submitButton.innerHTML =
        '<i class="fa-solid fa-spinner fa-spin"></i> Adding...';

    try {

        await apiRequest('/expenses', {
            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                name: name,
                amount: amount,
                category: category
            })
        });

        form.reset();

        searchTerm = '';
        selectedCategory = 'All';

        const searchInput = document.querySelector(
            '.transaction-search input'
        );

        const filterSelect = document.querySelector(
            '.transaction-filter select'
        );

        if (searchInput) searchInput.value = '';
        if (filterSelect) filterSelect.value = 'All';

        await loadExpenses();

    } catch (error) {

        console.error('Error adding expense:', error);

        alert('Unable to add expense. Please try again.');

    } finally {

        submitButton.disabled = false;

        submitButton.innerHTML = `
            <i class="fa-solid fa-plus"></i>
            Add Expense
            <i class="fa-solid fa-arrow-right btn-arrow"></i>
        `;
    }
});

// ============================================
// DELETE EXPENSE
// ============================================

expenseList.addEventListener('click', async function(event) {

    const button = event.target.closest('.delete-btn');

    if (!button) return;

    const id = button.dataset.id;

    if (!id) return;

    const confirmed = confirm(
        'Are you sure you want to delete this expense?'
    );

    if (!confirmed) return;

    button.disabled = true;
    button.textContent = 'Deleting...';

    try {

        await apiRequest(`/expenses/${encodeURIComponent(id)}`, {
            method: 'DELETE'
        });

        await loadExpenses();

    } catch (error) {

        console.error('Error deleting expense:', error);

        alert('Unable to delete expense. Please try again.');

        button.disabled = false;
        button.textContent = 'Delete';
    }
});

// ============================================
// INITIALIZE APPLICATION
// ============================================

setupTransactionControls();
loadExpenses();
