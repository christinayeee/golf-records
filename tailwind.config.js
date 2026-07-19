/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // 奶油 / 蜜桃底色
        cream: '#FFF7EE',
        peach: '#FFE7D6',
        // 珊瑚粉主色（品牌色）
        coral: {
          DEFAULT: '#FF9F87',
          soft: '#FFB9A8',
          deep: '#F27E63',
        },
        // 鼠尾草绿（草坪）
        sage: {
          DEFAULT: '#8FBF9F',
          soft: '#BFE0C8',
          deep: '#5E9E75',
        },
        // 黄油黄高亮
        butter: '#FFD97D',
        // 天空蓝点缀
        sky: '#A7D3E8',
        // 柔和大地色点缀（编辑风）
        clay: '#C97C5D',
        olive: '#8A9A5B',
        mustard: '#E5B25D',
        dust: '#B7A6C9',
        // 文字
        ink: '#4A3B30',
        'ink-soft': '#9C8574',
      },
      fontFamily: {
        rounded: [
          '"Quicksand"',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          'system-ui',
          'sans-serif',
        ],
        // 柔和衬线，用于大标题
        display: [
          '"Fraunces"',
          '"Songti SC"',
          '"PingFang SC"',
          'Georgia',
          'serif',
        ],
      },
      borderRadius: {
        blob: '2rem',
        pill: '999px',
      },
      boxShadow: {
        soft: '0 8px 24px -12px rgba(242, 126, 99, 0.35)',
        'soft-lg': '0 16px 40px -16px rgba(242, 126, 99, 0.4)',
        pop: '0 4px 0 0 rgba(242, 126, 99, 0.25)',
      },
      keyframes: {
        wiggle: {
          '0%, 100%': { transform: 'rotate(-4deg)' },
          '50%': { transform: 'rotate(4deg)' },
        },
        'bounce-in': {
          '0%': { transform: 'scale(0.6)', opacity: '0' },
          '60%': { transform: 'scale(1.08)', opacity: '1' },
          '100%': { transform: 'scale(1)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
      animation: {
        wiggle: 'wiggle 0.6s ease-in-out',
        'bounce-in': 'bounce-in 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)',
        float: 'float 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
