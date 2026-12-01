// Chart instances
let tempHumChart = null;
let aqiGaugeChart = null;
let phChart = null;
let currentLocation = 'Global';
let fetchInterval = null;

// Frontend history state for charts
const MAX_HISTORY = 20;
let historyData = {
    timestamps: [],
    temperature: [],
    humidity: [],
    aqi: [],
    ph: []
};

// Initialization
document.addEventListener("DOMContentLoaded", () => {
    initCharts();
    setupEventListeners();
    fetchData(); // Initial fetch

    // Start global polling
    startPolling();
});

function startPolling() {
    if (fetchInterval) clearInterval(fetchInterval);
    fetchInterval = setInterval(fetchData, 3000);
}

function stopPolling() {
    if (fetchInterval) clearInterval(fetchInterval);
}

function setupEventListeners() {
    const btn = document.getElementById('search-btn');
    const input = document.getElementById('location-input');

    btn.addEventListener('click', () => {
        changeLocation(input.value);
    });

    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') changeLocation(input.value);
    });
}

function changeLocation(newLocation) {
    if (!newLocation.trim()) return;
    currentLocation = newLocation.trim();

    if (currentLocation.toLowerCase() === 'global') {
        startPolling();
    } else {
        stopPolling(); // Pause refresh for specific location search
    }

    document.getElementById('page-title').textContent = `Fetching data for ${currentLocation}...`;

    // Clear history to avoid weird line connecting old location to new location
    historyData = {
        timestamps: [],
        temperature: [],
        humidity: [],
        aqi: [],
        ph: []
    };

    tempHumChart.data.labels = [];
    tempHumChart.data.datasets.forEach(ds => ds.data = []);
    tempHumChart.update();

    aqiGaugeChart.data.labels = [];
    aqiGaugeChart.data.datasets[0].data = [];
    aqiGaugeChart.update();

    phChart.data.labels = [];
    phChart.data.datasets.forEach(ds => ds.data = []);
    phChart.update();

    fetchData(); // Fetch new location immediately
}

function initCharts() {
    // Chart defaults for light theme
    Chart.defaults.color = '#656d76';
    Chart.defaults.borderColor = 'rgba(31, 35, 40, 0.1)';

    const commonOptions = {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
            duration: 800,
            easing: 'easeOutQuart'
        },
        plugins: {
            legend: {
                position: 'top',
                labels: { font: { family: 'Inter', weight: 600 } }
            }
        },
        scales: {
            x: {
                grid: { display: false }
            }
        }
    };

    // Temp & Hum Mixed Chart
    const ctxTempHum = document.getElementById('tempHumChart').getContext('2d');
    
    // Create gradient for temperature line
    let tempGradient = ctxTempHum.createLinearGradient(0, 0, 0, 300);
    tempGradient.addColorStop(0, 'rgba(240, 136, 62, 0.4)');
    tempGradient.addColorStop(1, 'rgba(240, 136, 62, 0.01)');

    tempHumChart = new Chart(ctxTempHum, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    type: 'line',
                    label: 'Temperature (°C)',
                    data: [],
                    borderColor: '#f0883e',
                    backgroundColor: tempGradient,
                    borderWidth: 3,
                    tension: 0.4,
                    fill: true,
                    yAxisID: 'y'
                },
                {
                    type: 'bar',
                    label: 'Humidity (%)',
                    data: [],
                    backgroundColor: 'rgba(88, 166, 255, 0.7)',
                    borderRadius: 4,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            ...commonOptions,
            scales: {
                ...commonOptions.scales,
                y: { type: 'linear', display: true, position: 'left' },
                y1: { type: 'linear', display: true, position: 'right', grid: { drawOnChartArea: false }, min: 0, max: 100 }
            }
        }
    });

    // AQI Gauge Chart (Doughnut)
    const ctxAqiGauge = document.getElementById('aqiGaugeChart').getContext('2d');
    aqiGaugeChart = new Chart(ctxAqiGauge, {
        type: 'doughnut',
        data: {
            labels: ['Current AQI', 'Remaining'],
            datasets: [{
                data: [0, 500],
                backgroundColor: ['#1a7f37', '#e1e4e8'],
                borderWidth: 0,
                circumference: 180,
                rotation: 270,
                cutout: '80%'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: {
                animateRotate: true,
                animateScale: false,
                duration: 800
            },
            plugins: {
                legend: { display: false },
                tooltip: { enabled: false }
            }
        },
        plugins: [{
            id: 'textCenter',
            beforeDraw: function(chart) {
                var width = chart.width, height = chart.height, ctx = chart.ctx;
                ctx.restore();
                var fontSize = (height / 120).toFixed(2);
                ctx.font = "bold " + fontSize + "em Inter";
                ctx.textBaseline = "middle";
                var text = chart.data.datasets[0].data[0],
                    textX = Math.round((width - ctx.measureText(text).width) / 2),
                    textY = height / 1.3;
                ctx.fillStyle = "#1F2328";
                ctx.fillText(text, textX, textY);
                ctx.save();
            }
        }]
    });

    // pH Chart (Line with Gradient)
    const ctxPh = document.getElementById('phChart').getContext('2d');
    let phGradient = ctxPh.createLinearGradient(0, 0, 0, 300);
    phGradient.addColorStop(0, 'rgba(163, 113, 247, 0.4)');
    phGradient.addColorStop(1, 'rgba(163, 113, 247, 0.01)');

    phChart = new Chart(ctxPh, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'pH Level',
                    data: [],
                    borderColor: '#a371f7',
                    backgroundColor: phGradient,
                    borderWidth: 3,
                    tension: 0.4,
                    fill: true
                }
            ]
        },
        options: {
            ...commonOptions,
            scales: {
                ...commonOptions.scales,
                y: { min: 0, max: 14 }
            }
        }
    });
}

async function fetchData() {
    try {
        const url = `/api/data?location=${encodeURIComponent(currentLocation)}`;
        const response = await fetch(url);
        const data = await response.json();

        // Update title based on backend resolution
        let titleSuffix = data.location_name;
        if (data.is_random) {
            titleSuffix = `Global Cycle: ${data.location_name}`;
        }
        document.getElementById('page-title').textContent = `Environmental Monitoring - ${titleSuffix}`;

        updateCards(data.current, data.status);
        updateAlerts(data.alerts);

        // Update history data on the frontend
        const now = new Date();
        const timeString = now.getHours().toString().padStart(2, '0') + ':' +
            now.getMinutes().toString().padStart(2, '0') + ':' +
            now.getSeconds().toString().padStart(2, '0');

        historyData.timestamps.push(timeString);
        historyData.temperature.push(data.current.temperature);
        historyData.humidity.push(data.current.humidity);
        historyData.aqi.push(data.current.aqi);
        historyData.ph.push(data.current.ph);

        if (historyData.timestamps.length > MAX_HISTORY) {
            historyData.timestamps.shift();
            historyData.temperature.shift();
            historyData.humidity.shift();
            historyData.aqi.shift();
            historyData.ph.shift();
        }

        updateCharts(historyData);

    } catch (error) {
        console.error("Error fetching data:", error);
    }
}

function updateCards(current, status) {
    const parameters = ['temperature', 'humidity', 'aqi', 'ph'];

    parameters.forEach(param => {
        // Update values
        document.getElementById(`val-${param}`).textContent = current[param];

        // Update badge text and class
        const badge = document.getElementById(`badge-${param}`);
        badge.textContent = status[param].toUpperCase();
        badge.className = `status-badge ${status[param]}`;

        // Update card border class
        const card = document.getElementById(`card-${param}`);
        card.className = `card border-${status[param]}`;
    });
}

function updateAlerts(alerts) {
    const container = document.getElementById('alerts-container');
    container.innerHTML = ''; // Clear current alerts

    // SVG Icons
    const icons = {
        danger: `<svg class="alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>`,
        warning: `<svg class="alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`,
        safe: `<svg class="alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`
    };

    alerts.forEach(alertText => {
        const div = document.createElement('div');
        let type = 'safe';

        if (alertText.includes('CRITICAL')) {
            type = 'danger';
        } else if (alertText.includes('WARNING')) {
            type = 'warning';
        }

        div.className = `alert-item ${type}`;
        div.innerHTML = `${icons[type]} <span>${alertText}</span>`;
        container.appendChild(div);
    });
}

function updateCharts(history) {
    // Update Temp/Hum Mixed Chart
    tempHumChart.data.labels = [...history.timestamps];
    tempHumChart.data.datasets[0].data = [...history.temperature];
    tempHumChart.data.datasets[1].data = [...history.humidity];
    tempHumChart.update();

    // Update AQI Gauge Chart
    const currentAqi = history.aqi[history.aqi.length - 1] || 0;
    aqiGaugeChart.data.datasets[0].data = [currentAqi, Math.max(0, 500 - currentAqi)];
    
    // Dynamically change Gauge color based on AQI value
    let aqiColor = '#1a7f37'; // Green
    if (currentAqi > 50) aqiColor = '#d29922'; // Yellow
    if (currentAqi > 100) aqiColor = '#f0883e'; // Orange
    if (currentAqi > 150) aqiColor = '#cf222e'; // Red
    if (currentAqi > 200) aqiColor = '#8250df'; // Purple
    if (currentAqi > 300) aqiColor = '#660000'; // Maroon
    
    aqiGaugeChart.data.datasets[0].backgroundColor[0] = aqiColor;
    aqiGaugeChart.update();

    // Update pH Line Chart
    phChart.data.labels = [...history.timestamps];
    phChart.data.datasets[0].data = [...history.ph];
    phChart.update();
}
