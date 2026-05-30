/**
 * 天气应用主逻辑
 * 使用 Open-Meteo API (免费，无需 API Key)
 */

// DOM 元素引用
const elements = {
  citySelect: document.getElementById('citySelect'),
  currentCity: document.getElementById('currentCity'),
  currentDate: document.getElementById('currentDate'),
  currentTime: document.getElementById('currentTime'),
  weatherIcon: document.getElementById('weatherIcon'),
  temperature: document.getElementById('temperature'),
  weatherDesc: document.getElementById('weatherDesc'),
  feelsLike: document.getElementById('feelsLike'),
  humidity: document.getElementById('humidity'),
  windSpeed: document.getElementById('windSpeed'),
  precipitation: document.getElementById('precipitation'),
  hourlyContainer: document.getElementById('hourlyContainer'),
  dailyContainer: document.getElementById('dailyContainer'),
  loading: document.getElementById('loading'),
  errorMsg: document.getElementById('errorMsg'),
  errorText: document.getElementById('errorText'),
  refreshBtn: document.getElementById('refreshBtn'),
};

// 当前选中的城市
let currentCity = null;

/**
 * 初始化城市选择器
 */
function initCitySelector() {
  const fragment = document.createDocumentFragment();
  CITIES.forEach((city, index) => {
    const option = document.createElement('option');
    option.value = index;
    option.textContent = `${city.name}（${city.country}）`;
    fragment.appendChild(option);
  });
  elements.citySelect.appendChild(fragment);
}

/**
 * 城市搜索逻辑
 */
function initCitySearch() {
  const searchInput = document.getElementById('citySearch');
  const suggestions = document.getElementById('searchSuggestions');
  let activeIndex = -1;
  let debounceTimer = null;

  searchInput.addEventListener('input', function () {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const query = this.value.trim();
      if (!query) {
        suggestions.classList.add('hidden');
        suggestions.innerHTML = '';
        activeIndex = -1;
        return;
      }
      showSuggestions(query);
    }, 150);
  });

  searchInput.addEventListener('keydown', function (e) {
    const items = suggestions.querySelectorAll('.suggestion-item:not(.suggestion-empty)');
    if (items.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIndex = Math.min(activeIndex + 1, items.length - 1);
      updateActiveItem(items);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIndex = Math.max(activeIndex - 1, 0);
      updateActiveItem(items);
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      items[activeIndex].click();
    } else if (e.key === 'Escape') {
      suggestions.classList.add('hidden');
      searchInput.blur();
    }
  });

  // 点击外部关闭建议列表
  document.addEventListener('click', function (e) {
    if (!searchInput.contains(e.target) && !suggestions.contains(e.target)) {
      suggestions.classList.add('hidden');
    }
  });

  function updateActiveItem(items) {
    items.forEach((item, i) => {
      item.classList.toggle('active', i === activeIndex);
    });
    items[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }

  // 省份前缀列表
  const PROVINCE_PREFIXES = [
    '广东', '浙江', '江苏', '山东', '福建', '安徽', '广西', '四川',
    '湖南', '湖北', '河北', '江西', '辽宁', '陕西', '云南', '贵州',
    '山西', '吉林', '黑龙江', '甘肃', '新疆', '内蒙古', '西藏', '宁夏',
    '青海', '海南',
  ];

  function showSuggestions(query) {
    const results = [];

    // 1. 在 CITIES 中搜索（城市名包含查询词，或查询词包含城市名）
    CITIES.forEach((city, idx) => {
      if (city.name.includes(query) || query.includes(city.name)) {
        results.push({
          type: 'city',
          label: city.name,
          sublabel: city.country,
          index: idx,
        });
      }
    });

    // 2. 在 DISTRICTS 中搜索区/县名
    if (typeof DISTRICTS !== 'undefined') {
      Object.keys(DISTRICTS).forEach((districtKey) => {
        if (districtKey.includes(query) || query.includes(districtKey.replace(/^.+_/, ''))) {
          const district = DISTRICTS[districtKey];
          const cityIdx = CITIES.findIndex(c => c.name === district.parentCity || c.name.startsWith(district.parentCity));
          if (cityIdx >= 0) {
            results.push({
              type: 'district',
              label: `${district.parentCity}·${districtKey.replace(/^.+_/, '')}`,
              sublabel: `${district.city}`,
              index: cityIdx,
              lat: district.lat,
              lng: district.lng,
            });
          }
        }
      });
    }

    // 3. 在 CITIES_EXTRA 中搜索（县级市/扩展城市）
    if (typeof CITIES_EXTRA !== 'undefined') {
      // 尝试从查询中提取城市名（去除省份前缀）
      let cityName = query;
      for (const prefix of PROVINCE_PREFIXES) {
        if (query.startsWith(prefix)) {
          cityName = query.slice(prefix.length);
          break;
        }
      }
      // 在 CITIES_EXTRA 中搜索
      for (const [key, info] of Object.entries(CITIES_EXTRA)) {
        if (key.includes(cityName) || cityName.includes(key)) {
          results.push({
            type: 'extra',
            label: key,
            sublabel: '中国',
            lat: info.lat,
            lng: info.lng,
          });
        }
      }
    }

    // 去重（按 label 去重）
    const seen = new Set();
    const uniqueResults = results.filter(r => {
      const key = r.label;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    renderSuggestions(uniqueResults, query);
  }

  function renderSuggestions(results, query) {
    suggestions.innerHTML = '';

    if (results.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'suggestion-item suggestion-empty';
      empty.textContent = `未找到 "${query}" 相关的城市`;
      suggestions.appendChild(empty);
      suggestions.classList.remove('hidden');
      activeIndex = -1;
      return;
    }

    // 最多显示10条
    const display = results.slice(0, 10);
    display.forEach((r) => {
      const item = document.createElement('div');
      item.className = 'suggestion-item';
      item.innerHTML = `
        <span class="suggestion-name">${r.label}</span>
        <span class="suggestion-region">${r.sublabel}</span>
      `;
      item.addEventListener('click', function () {
        selectSuggestion(r);
      });
      suggestions.appendChild(item);
    });

    suggestions.classList.remove('hidden');
    activeIndex = -1;
  }

  function selectSuggestion(result) {
    if ((result.type === 'district' || result.type === 'extra') && result.lat && result.lng) {
      // 区级/县级市：使用精确坐标
      const customCity = {
        name: result.label,
        latitude: result.lat,
        longitude: result.lng,
      };
      if (result.index !== undefined) {
        elements.citySelect.value = String(result.index);
      } else {
        elements.citySelect.value = '';
      }
      loadWeather(customCity);
    } else {
      // 市级：使用 CITIES 中的坐标
      elements.citySelect.value = String(result.index);
      loadWeather(CITIES[result.index]);
    }
    suggestions.classList.add('hidden');
    searchInput.value = '';
  }
}

/**
 * 获取天气数据
 */
async function fetchWeatherData(city) {
  const baseUrl = 'https://api.open-meteo.com/v1/forecast';
  const params = new URLSearchParams({
    latitude: city.latitude,
    longitude: city.longitude,
    hourly: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max',
    timezone: 'auto',
    forecast_days: 7,
  });

  const response = await fetch(`${baseUrl}?${params}`);
  if (!response.ok) throw new Error('无法获取天气数据');
  return response.json();
}

/**
 * 获取风的描述
 */
function getWindDescription(speed) {
  if (speed < 1) return '无风';
  if (speed < 5) return '微风';
  if (speed < 11) return '轻风';
  if (speed < 19) return '和风';
  if (speed < 28) return '强风';
  return '大风';
}

/**
 * 格式化时间
 */
function formatHour(timeStr) {
  const date = new Date(timeStr);
  return `${String(date.getHours()).padStart(2, '0')}:00`;
}

/**
 * 判断是否为当前小时
 */
function isCurrentHour(timeStr) {
  const now = new Date();
  const target = new Date(timeStr);
  return (
    now.getFullYear() === target.getFullYear() &&
    now.getMonth() === target.getMonth() &&
    now.getDate() === target.getDate() &&
    now.getHours() === target.getHours()
  );
}

/**
 * 获取星期几
 */
function getDayOfWeek(dateStr, index) {
  if (index === 0) return '今天';
  if (index === 1) return '明天';
  const date = new Date(dateStr);
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return weekdays[date.getDay()];
}

/**
 * 格式化日期
 */
function formatDate(dateStr) {
  const date = new Date(dateStr);
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

/**
 * 渲染当前天气
 */
function renderCurrentWeather(data, city) {
  const now = new Date();
  const currentHour = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    now.getHours()
  );

  // 找到最接近当前时间的小时索引
  let closestIdx = 0;
  let minDiff = Infinity;
  data.hourly.time.forEach((t, i) => {
    const diff = Math.abs(new Date(t).getTime() - currentHour.getTime());
    if (diff < minDiff) {
      minDiff = diff;
      closestIdx = i;
    }
  });

  const idx = closestIdx;
  const weatherCode = data.hourly.weather_code[idx];
  const weatherInfo = getWeatherInfo(weatherCode);

  elements.currentCity.textContent = city.name;
  elements.currentDate.textContent = formatDate(data.daily.time[0]);
  elements.currentTime.textContent = formatHour(data.hourly.time[idx]);
  elements.weatherIcon.textContent = weatherInfo.icon;
  elements.temperature.textContent = `${Math.round(data.hourly.temperature_2m[idx])}°C`;
  elements.weatherDesc.textContent = weatherInfo.description;
  elements.feelsLike.textContent = `体感温度 ${Math.round(data.hourly.apparent_temperature[idx])}°C`;
  elements.humidity.textContent = `${data.hourly.relative_humidity_2m[idx]}%`;
  elements.windSpeed.textContent = `${data.hourly.wind_speed_10m[idx].toFixed(1)} km/h ${getWindDescription(data.hourly.wind_speed_10m[idx])}`;
  elements.precipitation.textContent = `${data.hourly.precipitation_probability[idx]}%`;
}

/**
 * 渲染小时预报 (今天 + 明天，每3小时)
 */
function renderHourlyForecast(data) {
  elements.hourlyContainer.innerHTML = '';

  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 2);
  const endStr = tomorrow.toISOString().split('T')[0];

  // 过滤出今天和明天的数据，但只取未来的时间点
  const hourlyData = [];
  for (let i = 0; i < data.hourly.time.length; i++) {
    const timeStr = data.hourly.time[i];
    const date = new Date(timeStr);
    // 每3小时显示一个，但保留所有当前小时附近的数据
    if (date >= now && timeStr < endStr) {
      hourlyData.push({
        time: timeStr,
        temp: data.hourly.temperature_2m[i],
        weatherCode: data.hourly.weather_code[i],
        precipitation: data.hourly.precipitation_probability[i],
      });
    }
  }

  // 每3小时取一个
  const filtered = hourlyData.filter((_, i) => i % 3 === 0);

  if (filtered.length === 0) return;

  filtered.forEach((item) => {
    const weatherInfo = getWeatherInfo(item.weatherCode);
    const isCurrent = isCurrentHour(item.time);
    const hour = formatHour(item.time);

    const card = document.createElement('div');
    card.className = `hourly-card${isCurrent ? ' current' : ''}`;
    card.innerHTML = `
      <div class="hourly-time">${hour}</div>
      <div class="hourly-icon">${weatherInfo.icon}</div>
      <div class="hourly-temp">${Math.round(item.temp)}°</div>
      <div class="hourly-precip">
        <span class="precip-icon">💧</span>
        ${item.precipitation}%
      </div>
    `;
    elements.hourlyContainer.appendChild(card);
  });
}

/**
 * 渲染7天预报
 */
function renderDailyForecast(data) {
  elements.dailyContainer.innerHTML = '';

  data.daily.time.forEach((dateStr, i) => {
    const weatherCode = data.daily.weather_code[i];
    const weatherInfo = getWeatherInfo(weatherCode);
    const dayName = getDayOfWeek(dateStr, i);

    const card = document.createElement('div');
    card.className = `daily-card${i === 0 ? ' today' : ''}`;
    card.innerHTML = `
      <div class="daily-day">${dayName}</div>
      <div class="daily-date">${formatDate(dateStr)}</div>
      <div class="daily-icon">${weatherInfo.icon}</div>
      <div class="daily-desc">${weatherInfo.description}</div>
      <div class="daily-temps">
        <span class="temp-max">${Math.round(data.daily.temperature_2m_max[i])}°</span>
        <span class="temp-sep">/</span>
        <span class="temp-min">${Math.round(data.daily.temperature_2m_min[i])}°</span>
      </div>
      <div class="daily-details">
        <div class="detail-item">
          <span class="detail-label">降水</span>
          <span>${data.daily.precipitation_probability_max[i]}%</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">风速</span>
          <span>${data.daily.wind_speed_10m_max[i].toFixed(1)} km/h</span>
        </div>
      </div>
    `;
    elements.dailyContainer.appendChild(card);
  });
}

/**
 * 加载天气数据
 */
async function loadWeather(city) {
  elements.loading.classList.remove('hidden');
  elements.errorMsg.classList.add('hidden');
  elements.currentCity.textContent = city.name;

  try {
    const data = await fetchWeatherData(city);
    renderCurrentWeather(data, city);
    renderHourlyForecast(data);
    renderDailyForecast(data);
    currentCity = city;
  } catch (err) {
    elements.errorText.textContent = '获取天气数据失败，请检查网络连接后重试。';
    elements.errorMsg.classList.remove('hidden');
  } finally {
    elements.loading.classList.add('hidden');
  }
}

/**
 * 城市选择变化
 */
function onCityChange() {
  const index = parseInt(elements.citySelect.value);
  if (isNaN(index)) return;
  const city = CITIES[index];
  loadWeather(city);
}

/**
 * 获取默认城市（广州·越秀区）的索引
 */
function getDefaultCityIndex() {
  const idx = CITIES.findIndex(c => c.name === '广州·越秀区');
  return idx >= 0 ? idx : 2; // 2 是广州的硬编码回退
}

/**
 * 尝试检测用户位置
 */
function detectLocation() {
  if (!navigator.geolocation) {
    // 默认显示广州越秀区
    const defaultIdx = getDefaultCityIndex();
    elements.citySelect.value = String(defaultIdx);
    onCityChange();
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { latitude, longitude } = position.coords;
      // 查找最近的城市
      let nearest = CITIES[0];
      let minDist = Infinity;
      CITIES.forEach((city) => {
        const dist = Math.sqrt(
          Math.pow(city.latitude - latitude, 2) +
          Math.pow(city.longitude - longitude, 2)
        );
        if (dist < minDist) {
          minDist = dist;
          nearest = city;
        }
      });
      const idx = CITIES.indexOf(nearest);
      elements.citySelect.value = String(idx);
      loadWeather(nearest);
    },
    () => {
      // 定位失败，默认显示广州越秀区
      const defaultIdx = getDefaultCityIndex();
      elements.citySelect.value = String(defaultIdx);
      onCityChange();
    },
    { timeout: 5000 }
  );
}

/**
 * 初始化
 */
function init() {
  initCitySelector();
  initCitySearch();
  detectLocation();

  elements.citySelect.addEventListener('change', onCityChange);
  elements.refreshBtn.addEventListener('click', () => {
    if (currentCity) loadWeather(currentCity);
  });
}

// 页面加载后初始化
document.addEventListener('DOMContentLoaded', init);
