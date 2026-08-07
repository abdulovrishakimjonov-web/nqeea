function formatCountValue(value, el) {
    const prefix = (el.dataset.countPrefix || '').replace(/ {2,}/g, ' ')
    const postfix = (el.dataset.countPostfix || '').replace(/ {2,}/g, ' ')
    return `${prefix}${value}${postfix}`
}

function isInvalidCount(raw) {
    return (
        raw == null ||
        raw === '' ||
        raw === 'null' ||
        raw === 'NULL' ||
        Number.isNaN(+raw)
    )
}

function initCounterAnimation() {
    const targets = document.querySelectorAll('[data-count]')
    if (!targets.length || typeof IntersectionObserver === 'undefined') return

    const time = 1200
    const items = new Map()
    let rafId = null

    const stop = () => {
        if (rafId) cancelAnimationFrame(rafId)
        rafId = null
    }

    const loop = (t) => {
        const now = t || performance.now()

        items.forEach((state, el) => {
            if (state.start == null) state.start = now

            const p = Math.min((now - state.start) / time, 1)
            const eased = p < 0.5
                ? 2 * p * p
                : 1 - Math.pow(-2 * p + 2, 2) / 2
            const v = Math.floor(eased * state.target)

            if (v !== state.prev) {
                el.textContent = formatCountValue(v, el)
                state.prev = v
            }

            if (p >= 1) {
                if (state.target === 0 && el.hasAttribute('data-count-minus')) {
                    el.textContent = '-'
                }
                items.delete(el)
            }
        })

        if (!items.size) return stop()

        rafId = requestAnimationFrame(loop)
    }

    const start = el => {
        const raw = el.dataset.count

        if (isInvalidCount(raw)) {
            el.textContent = formatCountValue(0, el)
            return
        }

        const target = +raw

        if (target === 0 && el.hasAttribute('data-count-minus')) {
            el.textContent = '-'
            return
        }

        items.set(el, { start: null, prev: -1, target })

        if (rafId === null) rafId = requestAnimationFrame(loop)
    }

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return
            start(entry.target)
            observer.unobserve(entry.target)
        })
    })

    targets.forEach(el => observer.observe(el))

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) stop()
        else if (items.size && rafId === null) {
            rafId = requestAnimationFrame(loop)
        }
    })
}

function updateTabNavigationProgress(navigation, index, total) {
    if (!navigation || !total) return

    const progressLine = navigation.querySelector('[data-tab-progress]')
    if (!progressLine) return

    const progress = ((index + 1) / total) * 100
    progressLine.style.width = `${progress}%`
}

function switchToTab(i, tabButtons, tabPanels) {
    if (i < 0 || i >= tabButtons.length || i >= tabPanels.length) return

    if (tabButtons[i].classList.contains('active')) return

    tabButtons.forEach(button => button.classList.remove('active'))
    tabButtons[i].classList.add('active')

    // Show the target panel first to prevent document height collapse
    if (tabPanels[i]) tabPanels[i].hidden = false
    tabPanels.forEach((panel, index) => {
        if (index !== i) panel.hidden = true
    })

    updateTabNavigationProgress(
        tabButtons[i]?.closest('.tab-navigation'),
        i,
        Math.min(tabButtons.length, tabPanels.length)
    )
}

const toggleMenu = () => {
    const menu = document.querySelector('.menu')

    if (!menu) return

    document.body.classList.toggle('sidebar-open')
    menu.classList.toggle('active')
}

function toggleSearch() {
    const searchBtn = document.querySelector('.header-search-btn')
    const searchWrapper = document.querySelector('.header-search-wrapper')
    const headerMenu = document.querySelector('.header-menu')
    const headerLang = document.querySelector('.header-lang')

    if (!searchWrapper || !searchBtn || !headerMenu || !headerLang) return

    searchWrapper.classList.toggle('active')

    if (headerMenu) {
        headerMenu.classList.toggle('hidden')
    }

    if (headerLang) {
        headerLang.classList.toggle('hidden')
    }

    if (searchWrapper.classList.contains('active')) {
        searchBtn.setAttribute('aria-expanded', 'true')
    } else {
        searchBtn.setAttribute('aria-expanded', 'false')
    }
}

function initTabSwitching() {
    const tabNavigations = document.querySelectorAll('.tab-navigation')

    tabNavigations.forEach(navigation => {
        const system = navigation.querySelector('.tab-button')?.dataset?.tabSystem

        if (!system) return

        const tabButtons = navigation.querySelectorAll(
            `[data-tab-system="${system}"]`
        )
        const tabPanels = document.querySelectorAll(
            `.tab-panel[data-tab-system="${system}"]`
        )
        const availableTabs = Math.min(tabButtons.length, tabPanels.length)

        if (!availableTabs) return

        tabButtons.forEach((button, index) => {
            button.addEventListener('click', e => {
                e.preventDefault()

                if (index >= availableTabs) return

                switchToTab(index, tabButtons, tabPanels)
                initFaqs()
                button.focus({ preventScroll: true })
            })

            button.addEventListener('keydown', e => {
                let nextIndex = index

                if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                    nextIndex = index > 0 ? index - 1 : availableTabs - 1
                    e.preventDefault()
                } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                    nextIndex = index < availableTabs - 1 ? index + 1 : 0
                    e.preventDefault()
                } else if (e.key === 'Home') {
                    nextIndex = 0
                    e.preventDefault()
                } else if (e.key === 'End') {
                    nextIndex = availableTabs - 1
                    e.preventDefault()
                }

                if (nextIndex !== index && nextIndex < availableTabs) {
                    switchToTab(nextIndex, tabButtons, tabPanels)
                    initFaqs()
                    tabButtons[nextIndex].focus({ preventScroll: true })
                }
            })
        })

        tabPanels.forEach((panel, index) => {
            const nextButton = panel.querySelector('.form-button[type="button"]')

            if (!nextButton) return

            nextButton.addEventListener('click', e => {
                e.preventDefault()

                const activeIndex = [...tabButtons].findIndex(button =>
                    button.classList.contains('active')
                )
                const currentIndex = activeIndex >= 0 ? activeIndex : index
                const nextIndex = currentIndex + 1

                if (nextIndex >= availableTabs) return

                switchToTab(nextIndex, tabButtons, tabPanels)
                tabButtons[nextIndex].focus({ preventScroll: true })
            })
        })

        switchToTab(0, tabButtons, tabPanels)
    })
}

function initTooltips() {
    if (typeof bootstrap === 'undefined' || !bootstrap.Tooltip) return

    document.querySelectorAll(
        '.line-clamp-1, .line-clamp-2, .line-clamp-3, .line-clamp-4, .line-clamp-5'
    ).forEach(el => {
        if (el.classList.contains('no-tooltip')) return;

        const isClamped = el.scrollHeight > el.offsetHeight;

        if (isClamped && !el.hasAttribute('data-bs-toggle')) {
            el.setAttribute('data-bs-toggle', 'tooltip');
            el.setAttribute('data-bs-placement', 'bottom');
            el.setAttribute('data-bs-custom-class', 'custom-tooltip');
            el.setAttribute('data-bs-title', el.innerText.trim());

            new bootstrap.Tooltip(el);
        }
    });
}

function handleFaqClick(item, activeState) {
    const active = activeState.current
    if (active && active !== item) {
        active.classList.remove('active')
        const prev = active.querySelector('.answer')
        if (prev) prev.style.maxHeight = '0px'
    }
    const wasActive = item.classList.contains('active')

    item.classList.toggle('active')

    const a = item.querySelector('.answer')

    if (a) {
        a.style.maxHeight = wasActive ? '0px' : a.scrollHeight + 25 + 'px'
    }

    activeState.current = item.classList.contains('active') ? item : null
}

function initFaqs() {
    // Remove existing event listeners by cloning nodes
    const items = document.querySelectorAll('.faq-item')
    items.forEach(item => {
        // Remove existing click listeners by replacing the element
        const newItem = item.cloneNode(true)
        item.parentNode.replaceChild(newItem, item)
    })

    let active
    const itemsAfterReset = document.querySelectorAll('.faq-item')
    itemsAfterReset.forEach(item => {
        item.classList.remove('active')
        const answer = item.querySelector('.answer')
        if (answer) answer.style.maxHeight = '0px'
    })
    if (!itemsAfterReset.length) return

    const first = itemsAfterReset[0]
    first.classList.add('active')

    const firstAnswer = first.querySelector('.answer')
    if (firstAnswer) firstAnswer.style.maxHeight = firstAnswer.scrollHeight + 0 + 'px'

    active = first

    const activeState = { current: active }

    itemsAfterReset.forEach(item => {
        item.addEventListener('click', e => {
            if (e.target.closest('.answer')) return
            handleFaqClick(item, activeState)
        })
    })
}

function initAos() {
    if (typeof AOS === 'undefined' || !AOS.init) return

    AOS.init({
        disable: window.innerWidth < 768,
        once: true,
        duration: 400
    })
}

function initSmoothScroll() {
    if (typeof Lenis === 'undefined') return
    if (window.innerWidth < 768) return

    const lenis = new Lenis()

    function raf(t) {
        lenis.raf(t)
        requestAnimationFrame(raf)
    }

    requestAnimationFrame(raf)
}

function initPhoneMask() {
    if (typeof IMask === 'undefined') return

    const inputs = document.querySelectorAll('input[type="tel"]')
    inputs.forEach(input => {
        IMask(input, {
            mask: '+998 00-000-00-00',
            lazy: false
        })
    })
}

function initFormValidation() {
    const form = document.querySelector('#myForm')
    if (!form) return

    form.addEventListener('submit', function (e) {
        e.preventDefault()
        let isValid = true
        const requiredFields = form.querySelectorAll('.required')
        requiredFields.forEach(field => {
            if (field.type === 'email') {
                const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
                if (!emailPattern.test(field.value.trim())) {
                    isValid = false
                    field.classList.add('is-invalid')
                } else {
                    field.classList.remove('is-invalid')
                }
            } else if (field.type === 'tel') {
                const phonePattern = /^\+998 \d{2}-\d{3}-\d{2}-\d{2}$/
                if (!phonePattern.test(field.value.trim())) {
                    isValid = false
                    field.classList.add('is-invalid')
                }
                else {
                    field.classList.remove('is-invalid')
                }
            } else if (field.tagName.toLowerCase() === 'select') {
                if (!field.value) {
                    isValid = false
                    field.classList.add('is-invalid')
                } else {
                    field.classList.remove('is-invalid')
                }
            } else if (field.tagName.toLowerCase() === 'textarea' || (field.tagName.toLowerCase() === 'input' && field.type === 'text')) {
                if (!field.value.trim()) {
                    isValid = false
                    field.classList.add('is-invalid')
                } else {
                    field.classList.remove('is-invalid')
                }
            }
        })

        if (isValid) form.submit()
    })
}

function initDateInput() {
    if (typeof flatpickr === 'undefined') return

    document.querySelectorAll('input.date-input').forEach(input => {
        if (input._flatpickr) return

        const isRange = input.classList.contains('range')

        flatpickr(input, {
            mode: isRange ? 'range' : 'single',
            dateFormat: 'd-m-Y',
            position: 'below'
        })
    })
}

function initApp() {
    initCounterAnimation()
    initTabSwitching()
    initFaqs()
    initAos()
    // initSmoothScroll()
    initPhoneMask()
    initDateInput()
    initFormValidation()
}

function initAppOnFullLoad() {
    initTooltips()
}

window.switchToTabByIndex = function (system, i) {
    const index = Number(i)
    const tabButtons = document.querySelectorAll(
        `.tab-button[data-tab-system="${system}"]`
    )
    const tabPanels = document.querySelectorAll(
        `.tab-panel[data-tab-system="${system}"]`
    )

    if (
        Number.isInteger(index) &&
        index >= 0 &&
        index < tabPanels.length &&
        index < tabButtons.length
    ) {
        switchToTab(index, tabButtons, tabPanels)
    }
}

document.addEventListener('DOMContentLoaded', initApp)
window.addEventListener('load', initAppOnFullLoad)


var options = {
  series: [55, 25, 18, 13, 12, 15],

  chart: {
    type: 'donut',
    width: 450,
  },

  labels: [
    "E'lon qilingan",
    "Monitoring ostida",
    "Qayta ko'rib chiqilmoqda",
    "Muddati tugagan",
    "To'xtatilgan",
    "Bekor qilingan"
  ],

  colors: ['#059669', '#9333EA', '#3B82F6', '#4F46E5', '#DC2626', '#9CA3AF'],

  plotOptions: {
    pie: {
      borderRadius: 10,
      spacing: 5,
      donut: {
        size: '68%',
        labels: {
          show: true,
          total: {
            show: true,
            label: 'Total Orders',
          },
        },
      },
    },
  },

  stroke: {
    width: 0,
  },

  dataLabels: {
    enabled: false,
  },

  legend: {
    show: true,
    position: 'right',
    offsetX: 0,
    itemMargin: {
      vertical: 10
    }
  },

  title: {
    align: 'left',
  },

  responsive: [
    {
      breakpoint: 480,
      options: {
        chart: {
          width: 450,
        },
      },
    },
  ],
};

var chart = new ApexCharts(document.querySelector('#chart'), options);
chart.render();