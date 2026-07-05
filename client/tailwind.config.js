/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                primary: {
                    DEFAULT: '#1B7A43',
                    light: '#28a25c',
                    dark: '#12522c'
                },
                secondary: {
                    DEFAULT: '#F0A83C',
                    light: '#f3b85f',
                    dark: '#ca821d'
                },
                danger: {
                    DEFAULT: '#E5533D',
                    light: '#eb7562',
                    dark: '#c43d28'
                },
                success: {
                    DEFAULT: '#2C9A8F',
                    light: '#36beb0',
                    dark: '#20726a'
                },
                background: '#FAF9F6',
                charcoal: '#212421',
                slate: {
                    DEFAULT: '#6B7280',
                    light: '#9CA3AF',
                    dark: '#4B5563'
                }
            },
            fontFamily: {
                heading: ['Inter', 'Poppins', 'sans-serif'],
                body: ['Inter', 'sans-serif']
            }
        },
    },
    plugins: [],
}
