<template>
  <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="ice-body" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f7fcff"/>
        <stop offset="1" stop-color="#bfe4f6"/>
      </linearGradient>
    </defs>
    <!-- 冰块身体：圆角方块，左上浅、右下稍深 -->
    <rect x="9" y="11" width="46" height="46" rx="14" fill="url(#ice-body)" stroke="#9fd0e8" stroke-width="1.4"/>
    <!-- 冰面高光 -->
    <path d="M17 22 Q17 16 23 15" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="46" cy="19" r="1.8" fill="#ffffff"/>
    <!-- 眼睛 -->
    <ellipse cx="24" cy="33" rx="2.4" ry="3" fill="#3d6a85"/>
    <ellipse cx="40" cy="33" rx="2.4" ry="3" fill="#3d6a85"/>
    <circle cx="24.9" cy="31.8" r=".9" fill="#ffffff"/>
    <circle cx="40.9" cy="31.8" r=".9" fill="#ffffff"/>
    <!-- 腮红 -->
    <ellipse cx="18" cy="41" rx="3.2" ry="2" fill="#ffb3c3" opacity=".75"/>
    <ellipse cx="46" cy="41" rx="3.2" ry="2" fill="#ffb3c3" opacity=".75"/>
    <!-- 小嘴 -->
    <path d="M29.5 40 Q32 42.5 34.5 40" fill="none" stroke="#3d6a85" stroke-width="1.5" stroke-linecap="round"/>
  </svg>
</template>
