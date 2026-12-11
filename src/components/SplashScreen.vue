<script setup>
import { onMounted, ref } from 'vue'

const emit = defineEmits(['dismiss'])

const rainDrops = ref([
  { left: '6%', height: 28, delay: 0.1, duration: 0.75, opacity: 0.35 },
  { left: '12%', height: 38, delay: 0.45, duration: 0.9, opacity: 0.25 },
  { left: '19%', height: 32, delay: 0.15, duration: 0.8, opacity: 0.4 },
  { left: '26%', height: 42, delay: 0.6, duration: 1.0, opacity: 0.3 },
  { left: '33%', height: 24, delay: 0.05, duration: 0.7, opacity: 0.35 },
  { left: '39%', height: 46, delay: 0.35, duration: 0.85, opacity: 0.45 },
  { left: '47%', height: 36, delay: 0.2, duration: 0.95, opacity: 0.25 },
  { left: '54%', height: 30, delay: 0.5, duration: 0.75, opacity: 0.4 },
  { left: '61%', height: 44, delay: 0.1, duration: 0.85, opacity: 0.3 },
  { left: '68%', height: 26, delay: 0.4, duration: 0.9, opacity: 0.35 },
  { left: '76%', height: 40, delay: 0.25, duration: 0.8, opacity: 0.45 },
  { left: '83%', height: 34, delay: 0.55, duration: 1.05, opacity: 0.25 },
  { left: '89%', height: 48, delay: 0.15, duration: 0.75, opacity: 0.35 },
  { left: '95%', height: 28, delay: 0.3, duration: 0.85, opacity: 0.4 }
])

function onScreenClick() {
  emit('dismiss')
}
</script>

<template>
  <section class="splash-screen" role="status" aria-label="YTT Phone 正在启动" @click="onScreenClick">
    <!-- 雨水动画层 -->
    <div class="rain-container" aria-hidden="true">
      <div
        v-for="(drop, index) in rainDrops"
        :key="index"
        class="rain-streak"
        :style="{
          left: drop.left,
          height: `${drop.height}px`,
          animationDuration: `${drop.duration}s`,
          animationDelay: `${drop.delay}s`,
          opacity: drop.opacity
        }"
      ></div>
      <!-- 柔和雨雾光晕 -->
      <div class="rain-mist"></div>
    </div>

    <!-- 胶片展开动画与品牌主体 -->
    <div class="splash-content">
      <!-- 胶片主体卷筒与展开的胶卷 -->
      <div class="film-assembly" aria-hidden="true">
        <!-- 胶卷暗盒 / 卷轴 -->
        <div class="film-canister">
          <div class="canister-rim top"></div>
          <div class="canister-body">
            <span class="canister-label">35mm</span>
          </div>
          <div class="canister-rim bottom"></div>
          <div class="canister-slit"></div>
        </div>

        <!-- 缓缓展开的胶片条 -->
        <div class="film-strip-wrapper">
          <div class="film-strip">
            <!-- 胶片上齿孔条 -->
            <div class="sprocket-track top">
              <span v-for="i in 8" :key="`t-${i}`" class="sprocket-hole"></span>
            </div>

            <!-- 胶卷画面帧 -->
            <div class="film-frames">
              <!-- 第1帧：微风细雨 -->
              <div class="film-frame">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" class="frame-art">
                  <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"></path>
                  <path d="M16 14v6"></path>
                  <path d="M8 14v6"></path>
                  <path d="M12 16v6"></path>
                </svg>
                <span class="frame-meta">01 · RAIN</span>
              </div>

              <!-- 第2帧：水滴涟漪 -->
              <div class="film-frame featured">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" class="frame-art">
                  <circle cx="12" cy="12" r="8"></circle>
                  <circle cx="12" cy="12" r="4"></circle>
                  <circle cx="12" cy="12" r="1.5"></circle>
                </svg>
                <span class="frame-meta">02 · CALM</span>
              </div>

              <!-- 第3帧：雨后光影 -->
              <div class="film-frame">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" class="frame-art">
                  <circle cx="12" cy="12" r="6"></circle>
                  <line x1="12" y1="2" x2="12" y2="4"></line>
                  <line x1="12" y1="20" x2="12" y2="22"></line>
                  <line x1="4.93" y1="4.93" x2="6.34" y2="6.34"></line>
                  <line x1="17.66" y1="17.66" x2="19.07" y2="19.07"></line>
                </svg>
                <span class="frame-meta">03 · LIGHT</span>
              </div>
            </div>

            <!-- 胶片下齿孔条 -->
            <div class="sprocket-track bottom">
              <span v-for="i in 8" :key="`b-${i}`" class="sprocket-hole"></span>
            </div>
          </div>
        </div>
      </div>

      <!-- 衬线字体品牌名 YTT Phone -->
      <div class="brand-typography">
        <h1 class="brand-title">YTT Phone</h1>
        <p class="brand-subtitle">POETIC RAIN & FILM EDITION</p>
      </div>

      <!-- 三个点的加载动画 -->
      <div class="loading-dots" aria-label="加载中">
        <span class="dot"></span>
        <span class="dot"></span>
        <span class="dot"></span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.splash-screen {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f4f4f6;
  overflow: hidden;
  user-select: none;
  cursor: pointer;
}

/* 雨水容器与雨滴轨迹 */
.rain-container {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.rain-streak {
  position: absolute;
  top: -60px;
  width: 1.2px;
  background: linear-gradient(180deg, transparent 0%, rgba(138, 144, 156, 0.45) 80%, rgba(138, 144, 156, 0.75) 100%);
  border-radius: 999px;
  transform: rotate(11deg);
  animation: rain-fall linear infinite;
}

@keyframes rain-fall {
  0% {
    transform: translateY(-60px) rotate(11deg);
  }
  100% {
    transform: translateY(105vh) rotate(11deg);
  }
}

.rain-mist {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.45) 0%, rgba(244, 244, 246, 0.2) 75%);
  pointer-events: none;
}

/* 主内容居中 */
.splash-content {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

/* 胶卷组合 */
.film-assembly {
  display: flex;
  align-items: center;
  margin-bottom: 24px;
  filter: drop-shadow(0 12px 28px rgba(0, 0, 0, 0.06));
}

/* 胶卷暗盒 (Canister) */
.film-canister {
  position: relative;
  width: 22px;
  height: 72px;
  background: linear-gradient(135deg, #373b42 0%, #25282e 50%, #1e2025 100%);
  border-radius: 4px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: -2px 4px 12px rgba(0, 0, 0, 0.15), inset 1px 0 2px rgba(255, 255, 255, 0.15);
  z-index: 3;
}

.canister-rim {
  position: absolute;
  width: 26px;
  height: 4px;
  background: #505560;
  border-radius: 2px;
}

.canister-rim.top {
  top: -3px;
}

.canister-rim.bottom {
  bottom: -3px;
}

.canister-body {
  transform: rotate(-90deg);
}

.canister-label {
  font-size: 7px;
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: rgba(255, 255, 255, 0.4);
}

.canister-slit {
  position: absolute;
  right: -2px;
  top: 6px;
  bottom: 6px;
  width: 2px;
  background: #15171a;
}

/* 胶片缓缓展开动效 */
.film-strip-wrapper {
  overflow: hidden;
  animation: film-unfurl 1.15s cubic-bezier(0.16, 1, 0.3, 1) 0.25s both;
  transform-origin: left center;
}

@keyframes film-unfurl {
  0% {
    max-width: 0;
    opacity: 0;
    transform: scaleX(0.2);
  }
  30% {
    opacity: 1;
  }
  100% {
    max-width: 260px;
    opacity: 1;
    transform: scaleX(1);
  }
}

.film-strip {
  width: 246px;
  height: 64px;
  background: #2a2e35;
  border-radius: 0 4px 4px 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 4px 6px;
  box-sizing: border-box;
  box-shadow: 2px 4px 14px rgba(0, 0, 0, 0.08);
}

/* 齿孔 */
.sprocket-track {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 6px;
  padding: 0 2px;
}

.sprocket-hole {
  width: 5px;
  height: 4px;
  background: #f4f4f6;
  border-radius: 1px;
}

/* 画面帧 */
.film-frames {
  display: flex;
  gap: 6px;
  height: 40px;
  align-items: center;
  justify-content: space-between;
}

.film-frame {
  flex: 1;
  height: 38px;
  background: rgba(255, 255, 255, 0.05);
  border: 0.5px solid rgba(255, 255, 255, 0.14);
  border-radius: 2px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.7);
  padding: 2px;
}

.film-frame.featured {
  background: rgba(255, 255, 255, 0.09);
  border-color: rgba(255, 255, 255, 0.22);
  color: rgba(255, 255, 255, 0.9);
}

.frame-art {
  width: 17px;
  height: 17px;
}

.frame-meta {
  font-size: 5px;
  font-family: ui-monospace, SFMono-Regular, monospace;
  color: rgba(255, 255, 255, 0.45);
  letter-spacing: 0.08em;
  margin-top: 1px;
}

/* 衬线字体品牌名 */
.brand-typography {
  text-align: center;
  animation: brand-emerge 0.95s cubic-bezier(0.16, 1, 0.3, 1) 0.65s both;
}

@keyframes brand-emerge {
  0% {
    opacity: 0;
    transform: translateY(10px);
    letter-spacing: 0.1em;
  }
  100% {
    opacity: 1;
    transform: translateY(0);
    letter-spacing: 0.18em;
  }
}

.brand-title {
  margin: 0;
  font-family: "Didot", "Bodoni MT", "Cinzel", "Playfair Display", "Baskerville", "Times New Roman", "Songti SC", "SimSun", serif;
  font-size: 26px;
  font-weight: 500;
  color: #272a30;
  letter-spacing: 0.18em;
  line-height: 1.2;
}

.brand-subtitle {
  margin: 6px 0 0;
  font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 8.5px;
  font-weight: 500;
  letter-spacing: 0.28em;
  color: #8c929e;
}

/* 三个点加载动画 */
.loading-dots {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 22px;
  animation: dots-fade 0.6s ease 0.95s both;
}

@keyframes dots-fade {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.loading-dots .dot {
  width: 4.5px;
  height: 4.5px;
  border-radius: 50%;
  background: #9ca3af;
  animation: dot-pulse 1.05s ease-in-out infinite;
}

.loading-dots .dot:nth-child(1) {
  animation-delay: 0s;
}

.loading-dots .dot:nth-child(2) {
  animation-delay: 0.18s;
}

.loading-dots .dot:nth-child(3) {
  animation-delay: 0.36s;
}

@keyframes dot-pulse {
  0%, 100% {
    transform: scale(0.85);
    opacity: 0.3;
    background: #b0b6c2;
  }
  50% {
    transform: scale(1.25);
    opacity: 1;
    background: #606674;
  }
}

@media (prefers-reduced-motion: reduce) {
  .rain-streak,
  .film-strip-wrapper,
  .brand-typography,
  .loading-dots,
  .loading-dots .dot {
    animation: none;
  }
  .film-strip-wrapper {
    max-width: 260px;
    opacity: 1;
    transform: none;
  }
}
</style>
