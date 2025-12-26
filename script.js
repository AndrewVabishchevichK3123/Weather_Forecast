// Конфигурация приложения
const CONFIG = {
    // Используем бесплатный API GeoDB Cities, не требующий ключа
    GEO_API_URL: 'https://geocoding-api.open-meteo.com/v1/search',
    WEATHER_API_URL: 'https://api.open-meteo.com/v1/forecast',
    CURRENT_WEATHER_API: 'https://api.open-meteo.com/v1/forecast'
};

// Состояние приложения
const state = {
    cities: [],
    currentCityIndex: 0,
    isLoading: false,
    isInitialized: false
};

// DOM элементы
const domElements = {
    // Кнопки
    refreshBtn: document.getElementById('refreshBtn'),
    addCityBtn: document.getElementById('addCityBtn'),
    saveCityBtn: document.getElementById('saveCityBtn'),
    cancelBtn: document.getElementById('cancelBtn'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    allowGeoBtn: document.getElementById('allowGeoBtn'),
    denyGeoBtn: document.getElementById('denyGeoBtn'),
    
    // Модальные окна
    addCityModal: document.getElementById('addCityModal'),
    geoModal: document.getElementById('geoModal'),
    
    // Форма
    cityInput: document.getElementById('cityInput'),
    citySuggestions: document.getElementById('citySuggestions'),
    cityError: document.getElementById('cityError'),
    
    // Индикаторы
    loadingIndicator: document.getElementById('loadingIndicator'),
    errorMessage: document.getElementById('errorMessage'),
    errorText: document.getElementById('errorText'),
    
    // Списки
    citiesList: document.getElementById('citiesList'),
    
    // Отображение погоды
    currentCityName: document.getElementById('currentCityName'),
    locationType: document.getElementById('locationType'),
    currentTemp: document.getElementById('currentTemp'),
    currentIcon: document.getElementById('currentIcon'),
    feelsLike: document.getElementById('feelsLike'),
    humidity: document.getElementById('humidity'),
    windSpeed: document.getElementById('windSpeed'),
    pressure: document.getElementById('pressure'),
    weatherDescription: document.getElementById('weatherDescription'),
    
    // Прогноз
    forecastDays: document.querySelectorAll('.forecast-day')
};

// Инициализация приложения
function initApp() {
    loadState();
    setupEventListeners();
    
    // Обновляем список городов в интерфейсе после загрузки
    updateCitiesList();
    
    if (state.cities.length === 0) {
        // Если нет сохраненных городов, запрашиваем геолокацию
        showGeoModal();
    } else {
        // Если есть сохраненные города, загружаем погоду для первого
        hideGeoModal();
        loadWeatherForCurrentCity();
    }
}

// Загрузка состояния из localStorage
function loadState() {
    const savedData = localStorage.getItem('weather_app_data');
    if (savedData) {
        try {
            const data = JSON.parse(savedData);
            state.cities = data.cities || [];
            state.currentCityIndex = data.currentCityIndex || 0;
            console.log('Загружено городов:', state.cities.length);
        } catch (e) {
            console.error('Ошибка загрузки состояния:', e);
            state.cities = [];
            state.currentCityIndex = 0;
        }
    } else {
        console.log('Нет сохраненных данных');
    }
}

// Сохранение состояния в localStorage
function saveState() {
    const data = {
        cities: state.cities,
        currentCityIndex: state.currentCityIndex
    };
    localStorage.setItem('weather_app_data', JSON.stringify(data));
    console.log('Сохранено городов:', state.cities.length);
}

// Настройка обработчиков событий
function setupEventListeners() {
    // Кнопка обновления
    domElements.refreshBtn.addEventListener('click', () => {
        loadWeatherForCurrentCity();
    });
    
    // Кнопка добавления города
    domElements.addCityBtn.addEventListener('click', () => {
        showAddCityModal();
    });
    
    // Закрытие модального окна добавления города
    domElements.closeModalBtn.addEventListener('click', hideAddCityModal);
    domElements.cancelBtn.addEventListener('click', hideAddCityModal);
    
    // Сохранение города
    domElements.saveCityBtn.addEventListener('click', saveCity);
    
    // Ввод в поле города
    domElements.cityInput.addEventListener('input', handleCityInput);
    
    // Геолокация
    domElements.allowGeoBtn.addEventListener('click', requestGeolocation);
    domElements.denyGeoBtn.addEventListener('click', () => {
        hideGeoModal();
        showAddCityModal();
    });
    
    // Клик вне модального окна
    window.addEventListener('click', (e) => {
        if (e.target === domElements.addCityModal) {
            hideAddCityModal();
        }
        if (e.target === domElements.geoModal) {
            hideGeoModal();
        }
    });
}

// Модальное окно геолокации
function showGeoModal() {
    domElements.geoModal.classList.remove('hidden');
}

function hideGeoModal() {
    domElements.geoModal.classList.add('hidden');
}

// Модальное окно добавления города
function showAddCityModal() {
    domElements.cityInput.value = '';
    domElements.cityInput.dataset.city = '';
    domElements.cityError.classList.add('hidden');
    domElements.citySuggestions.classList.add('hidden');
    domElements.addCityModal.classList.remove('hidden');
    domElements.cityInput.focus();
}

function hideAddCityModal() {
    domElements.addCityModal.classList.add('hidden');
}

// Запрос геолокации
function requestGeolocation() {
    if (!navigator.geolocation) {
        showError('Геолокация не поддерживается вашим браузером');
        hideGeoModal();
        showAddCityModal();
        return;
    }
    
    showLoading();
    
    navigator.geolocation.getCurrentPosition(
        async (position) => {
            try {
                const { latitude, longitude } = position.coords;
                
                // Получаем название города по координатам
                const cityName = await getCityNameByCoords(latitude, longitude);
                
                if (cityName) {
                    const city = {
                        name: cityName,
                        lat: latitude,
                        lon: longitude,
                        isCurrentLocation: true,
                        timestamp: Date.now() // Добавляем временную метку для уникальности
                    };
                    
                    // Проверяем, есть ли уже текущее местоположение
                    const existingCurrentIndex = state.cities.findIndex(c => c.isCurrentLocation);
                    if (existingCurrentIndex !== -1) {
                        // Заменяем существующее текущее местоположение
                        state.cities[existingCurrentIndex] = city;
                        state.currentCityIndex = existingCurrentIndex;
                    } else {
                        // Добавляем текущее местоположение как первый город
                        state.cities.unshift(city);
                        state.currentCityIndex = 0;
                    }
                    
                    saveState();
                    hideGeoModal();
                    updateCitiesList();
                    loadWeatherForCurrentCity();
                } else {
                    throw new Error('Не удалось определить город по координатам');
                }
            } catch (error) {
                console.error('Ошибка получения города по координатам:', error);
                showError('Не удалось получить данные о местоположении');
                hideGeoModal();
                showAddCityModal();
            }
        },
        (error) => {
            hideLoading();
            hideGeoModal();
            showAddCityModal();
            
            if (error.code === error.PERMISSION_DENIED) {
                showError('Доступ к геолокации отклонен. Пожалуйста, введите город вручную.');
            }
        }
    );
}

// Получение названия города по координатам через Nominatim (бесплатный)
async function getCityNameByCoords(lat, lon) {
    try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&addressdetails=1`;
        const response = await fetch(url);
        
        if (!response.ok) throw new Error('Ошибка получения города');
        
        const data = await response.json();
        return data.address.city || data.address.town || data.address.village || 'Неизвестный город';
    } catch (error) {
        console.error('Ошибка получения города по координатам:', error);
        return `Город (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
    }
}

// Обработка ввода города
async function handleCityInput() {
    const query = domElements.cityInput.value.trim();
    
    if (query.length < 2) {
        domElements.citySuggestions.classList.add('hidden');
        return;
    }
    
    try {
        const suggestions = await searchCities(query);
        showCitySuggestions(suggestions);
    } catch (error) {
        console.error('Ошибка поиска городов:', error);
    }
}

// Поиск городов через Open-Meteo Geocoding API (бесплатный)
async function searchCities(query) {
    try {
        const url = `${CONFIG.GEO_API_URL}?name=${encodeURIComponent(query)}&count=5&language=ru&format=json`;
        const response = await fetch(url);
        
        if (!response.ok) throw new Error('Ошибка API');
        
        const data = await response.json();
        return data.results || [];
    } catch (error) {
        console.error('Ошибка поиска городов:', error);
        return [];
    }
}

// Показать подсказки городов
function showCitySuggestions(cities) {
    domElements.citySuggestions.innerHTML = '';
    
    if (!cities || cities.length === 0) {
        domElements.citySuggestions.classList.add('hidden');
        return;
    }
    
    cities.forEach(city => {
        const div = document.createElement('div');
        div.className = 'suggestion-item';
        
        // Формируем отображаемое название
        let displayName = city.name;
        if (city.admin1) {
            displayName += `, ${city.admin1}`;
        }
        if (city.country) {
            displayName += `, ${city.country}`;
        }
        
        div.textContent = displayName;
        div.dataset.city = JSON.stringify({
            name: city.name,
            lat: city.latitude,
            lon: city.longitude,
            country: city.country || '',
            admin1: city.admin1 || '',
            timestamp: Date.now()
        });
        
        div.addEventListener('click', () => {
            const cityData = JSON.parse(div.dataset.city);
            domElements.cityInput.value = `${cityData.name}, ${cityData.admin1 || cityData.country}`;
            domElements.cityInput.dataset.city = JSON.stringify(cityData);
            domElements.citySuggestions.classList.add('hidden');
        });
        
        domElements.citySuggestions.appendChild(div);
    });
    
    domElements.citySuggestions.classList.remove('hidden');
}

// Сохранение города
async function saveCity() {
    const inputValue = domElements.cityInput.value.trim();
    const cityData = domElements.cityInput.dataset.city;
    
    if (!inputValue) {
        showCityError('Пожалуйста, введите название города');
        return;
    }
    
    if (!cityData) {
        // Если город не выбран из списка, пытаемся найти его
        try {
            const cities = await searchCities(inputValue);
            if (cities && cities.length > 0) {
                const selectedCity = cities[0];
                const newCityData = {
                    name: selectedCity.name,
                    lat: selectedCity.latitude,
                    lon: selectedCity.longitude,
                    country: selectedCity.country || '',
                    admin1: selectedCity.admin1 || '',
                    isCurrentLocation: false,
                    timestamp: Date.now()
                };
                
                addCityToList(newCityData);
            } else {
                showCityError('Город не найден. Пожалуйста, выберите из списка.');
                return;
            }
        } catch (error) {
            showCityError('Ошибка поиска города');
            return;
        }
    } else {
        // Если город выбран из списка
        const parsedCityData = JSON.parse(cityData);
        const newCityData = {
            ...parsedCityData,
            isCurrentLocation: false
        };
        
        addCityToList(newCityData);
    }
}

// Добавление города в список
function addCityToList(cityData) {
    // Проверяем, не добавлен ли уже этот город
    const isDuplicate = state.cities.some(city => 
        city.name === cityData.name && 
        Math.abs(city.lat - cityData.lat) < 0.1 && 
        Math.abs(city.lon - cityData.lon) < 0.1
    );
    
    if (isDuplicate) {
        showCityError('Этот город уже добавлен');
        return;
    }
    
    // Добавляем город в начало списка
    state.cities.unshift(cityData);
    state.currentCityIndex = 0;
    
    saveState();
    updateCitiesList();
    hideAddCityModal();
    loadWeatherForCurrentCity();
}

// Показать ошибку в форме
function showCityError(message) {
    domElements.cityError.textContent = message;
    domElements.cityError.classList.remove('hidden');
}

// Обновление списка городов
function updateCitiesList() {
    domElements.citiesList.innerHTML = '';
    
    if (state.cities.length === 0) {
        // Показываем сообщение, если нет городов
        const emptyMessage = document.createElement('li');
        emptyMessage.className = 'city-item empty-message';
        emptyMessage.innerHTML = '<span class="city-name">Нет добавленных городов</span>';
        domElements.citiesList.appendChild(emptyMessage);
        return;
    }
    
    state.cities.forEach((city, index) => {
        const li = document.createElement('li');
        li.className = `city-item ${index === state.currentCityIndex ? 'active' : ''}`;
        
        // Формируем отображаемое название
        let displayName = city.name;
        if (city.admin1 && !city.isCurrentLocation) {
            displayName += `, ${city.admin1}`;
        }
        
        li.innerHTML = `
            <span class="city-name">${displayName}${city.isCurrentLocation ? ' (Текущее)' : ''}</span>
            <button class="city-remove"><i class="fas fa-times"></i></button>
        `;
        
        li.addEventListener('click', () => {
            if (index !== state.currentCityIndex) {
                state.currentCityIndex = index;
                saveState();
                updateCitiesList();
                loadWeatherForCurrentCity();
            }
        });
        
        // Обработчик удаления города - теперь работает для всех городов
        const removeBtn = li.querySelector('.city-remove');
        if (removeBtn) {
            removeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                removeCity(index);
            });
        }
        
        domElements.citiesList.appendChild(li);
    });
}

// Удаление города
function removeCity(index) {
    // Удаляем город независимо от того, это текущее местоположение или нет
    state.cities.splice(index, 1);
    
    // Обновляем текущий индекс
    if (state.currentCityIndex >= state.cities.length) {
        state.currentCityIndex = Math.max(0, state.cities.length - 1);
    }
    
    saveState();
    updateCitiesList();
    
    if (state.cities.length > 0) {
        loadWeatherForCurrentCity();
    } else {
        // Если нет городов, показываем сообщение
        domElements.currentCityName.textContent = 'Нет выбранного города';
        domElements.currentTemp.textContent = '--°';
        domElements.weatherDescription.textContent = 'Добавьте город для отображения погоды';
        // Сбрасываем остальные данные
        domElements.locationType.textContent = '--';
        domElements.feelsLike.textContent = '--°';
        domElements.humidity.textContent = '--%';
        domElements.windSpeed.textContent = '-- м/с';
        domElements.pressure.textContent = '--';
        domElements.currentIcon.className = 'fas fa-question';
        
        // Сбрасываем прогноз
        domElements.forecastDays.forEach(day => {
            day.querySelector('.day-name').textContent = '--';
            day.querySelector('.day-icon').innerHTML = '<i class="fas fa-question"></i>';
            day.querySelector('.day-temp').textContent = '--° / --°';
            day.querySelector('.day-desc').textContent = '--';
        });
    }
}

// Загрузка погоды для текущего города
async function loadWeatherForCurrentCity() {
    if (state.cities.length === 0) {
        // Если нет городов, показываем сообщение
        domElements.currentCityName.textContent = 'Нет выбранного города';
        domElements.currentTemp.textContent = '--°';
        domElements.weatherDescription.textContent = 'Добавьте город для отображения погоды';
        return;
    }
    
    const city = state.cities[state.currentCityIndex];
    
    try {
        showLoading();
        hideError();
        
        const weatherData = await getWeatherData(city.lat, city.lon);
        updateWeatherDisplay(city, weatherData);
        hideLoading();
        
    } catch (error) {
        console.error('Ошибка загрузки погоды:', error);
        showError('Не удалось загрузить данные о погоде');
        hideLoading();
    }
}

// Получение данных о погоде через Open-Meteo API (бесплатный)
async function getWeatherData(lat, lon) {
    try {
        // Получаем текущую погоду и прогноз на 3 дня
        const url = `${CONFIG.WEATHER_API_URL}?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,pressure_msl,wind_speed_10m,weather_code&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3`;
        
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Ошибка получения погоды:', error);
        throw error;
    }
}

// Обновление отображения погоды
function updateWeatherDisplay(city, weatherData) {
    if (!weatherData || !weatherData.current) {
        showError('Нет данных о погоде');
        return;
    }
    
    // Информация о городе
    domElements.currentCityName.textContent = city.name;
    domElements.locationType.textContent = city.isCurrentLocation ? 'Автоматически' : 'Вручную';
    
    // Текущая погода
    const current = weatherData.current;
    domElements.currentTemp.textContent = `${Math.round(current.temperature_2m)}°`;
    domElements.feelsLike.textContent = `${Math.round(current.apparent_temperature)}°`;
    domElements.humidity.textContent = `${current.relative_humidity_2m}%`;
    domElements.windSpeed.textContent = `${current.wind_speed_10m} м/с`;
    domElements.pressure.textContent = `${Math.round(current.pressure_msl)}`;
    
    // Описание погоды и иконка
    const weatherInfo = getWeatherInfo(current.weather_code);
    domElements.weatherDescription.textContent = weatherInfo.description;
    domElements.currentIcon.className = weatherInfo.icon;
    
    // Прогноз на 3 дня
    updateForecastDisplay(weatherData);
}

// Обновление прогноза
function updateForecastDisplay(weatherData) {
    if (!weatherData.daily || !weatherData.daily.time) return;
    
    const dayNames = ['Сегодня', 'Завтра', 'Послезавтра'];
    
    for (let i = 0; i < 3 && i < weatherData.daily.time.length; i++) {
        const dayElement = domElements.forecastDays[i];
        
        const maxTemp = Math.round(weatherData.daily.temperature_2m_max[i]);
        const minTemp = Math.round(weatherData.daily.temperature_2m_min[i]);
        const weatherCode = weatherData.daily.weather_code[i];
        const weatherInfo = getWeatherInfo(weatherCode);
        
        // Обновляем DOM
        dayElement.querySelector('.day-name').textContent = dayNames[i];
        dayElement.querySelector('.day-icon').innerHTML = `<i class="${weatherInfo.icon}"></i>`;
        dayElement.querySelector('.day-temp').textContent = `${minTemp}° / ${maxTemp}°`;
        dayElement.querySelector('.day-desc').textContent = weatherInfo.description;
    }
}

// Получение информации о погоде по коду
function getWeatherInfo(weatherCode) {
    // Коды погоды WMO (Всемирной метеорологической организации)
    const weatherMap = {
        0: { description: 'Ясно', icon: 'fas fa-sun' },
        1: { description: 'Преимущественно ясно', icon: 'fas fa-sun' },
        2: { description: 'Переменная облачность', icon: 'fas fa-cloud-sun' },
        3: { description: 'Пасмурно', icon: 'fas fa-cloud' },
        45: { description: 'Туман', icon: 'fas fa-smog' },
        48: { description: 'Изморозь', icon: 'fas fa-smog' },
        51: { description: 'Морось', icon: 'fas fa-cloud-rain' },
        53: { description: 'Умеренная морось', icon: 'fas fa-cloud-rain' },
        55: { description: 'Сильная морось', icon: 'fas fa-cloud-showers-heavy' },
        56: { description: 'Ледяная морось', icon: 'fas fa-cloud-meatball' },
        57: { description: 'Сильная ледяная морось', icon: 'fas fa-cloud-meatball' },
        61: { description: 'Небольшой дождь', icon: 'fas fa-cloud-rain' },
        63: { description: 'Умеренный дождь', icon: 'fas fa-cloud-rain' },
        65: { description: 'Сильный дождь', icon: 'fas fa-cloud-showers-heavy' },
        66: { description: 'Ледяной дождь', icon: 'fas fa-cloud-meatball' },
        67: { description: 'Сильный ледяной дождь', icon: 'fas fa-cloud-meatball' },
        71: { description: 'Небольшой снег', icon: 'fas fa-snowflake' },
        73: { description: 'Умеренный снег', icon: 'fas fa-snowflake' },
        75: { description: 'Сильный снег', icon: 'fas fa-snowflake' },
        77: { description: 'Снежные зерна', icon: 'fas fa-snowflake' },
        80: { description: 'Небольшие ливни', icon: 'fas fa-cloud-rain' },
        81: { description: 'Умеренные ливни', icon: 'fas fa-cloud-showers-heavy' },
        82: { description: 'Сильные ливни', icon: 'fas fa-cloud-showers-heavy' },
        85: { description: 'Небольшие снегопады', icon: 'fas fa-snowflake' },
        86: { description: 'Сильные снегопады', icon: 'fas fa-snowflake' },
        95: { description: 'Гроза', icon: 'fas fa-bolt' },
        96: { description: 'Гроза с градом', icon: 'fas fa-bolt' },
        99: { description: 'Сильная гроза с градом', icon: 'fas fa-bolt' }
    };
    
    return weatherMap[weatherCode] || { description: 'Неизвестно', icon: 'fas fa-question' };
}

// Управление индикаторами
function showLoading() {
    state.isLoading = true;
    domElements.loadingIndicator.classList.remove('hidden');
}

function hideLoading() {
    state.isLoading = false;
    domElements.loadingIndicator.classList.add('hidden');
}

function showError(message) {
    domElements.errorText.textContent = message;
    domElements.errorMessage.classList.remove('hidden');
}

function hideError() {
    domElements.errorMessage.classList.add('hidden');
}

// Инициализация приложения при загрузке страницы
document.addEventListener('DOMContentLoaded', initApp);

// Добавляем отладочную информацию
window.addEventListener('beforeunload', () => {
    console.log('Состояние перед закрытием:', state);
});