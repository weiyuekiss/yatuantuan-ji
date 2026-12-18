<script setup>
const emit = defineEmits(['dismiss'])

function onScreenClick() {
  emit('dismiss')
}
</script>

<template>
  <section class="splash-screen" role="status" aria-label="正在加载" @click="onScreenClick">
    <div class="loading-dots" aria-hidden="true">
      <span class="dot"></span>
      <span class="dot"></span>
      <span class="dot"></span>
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
  background: #ffffff;
  overflow: hidden;
  user-select: none;
  cursor: pointer;
}

.loading-dots {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
}

.loading-dots .dot {
  width: 6.5px;
  height: 6.5px;
  border-radius: 50%;
  background: #2c2e33;
  animation: dot-bounce 0.76s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
}

.loading-dots .dot:nth-child(1) {
  animation-delay: 0s;
}

.loading-dots .dot:nth-child(2) {
  animation-delay: 0.14s;
}

.loading-dots .dot:nth-child(3) {
  animation-delay: 0.28s;
}

@keyframes dot-bounce {
  0%, 80%, 100% {
    transform: translateY(0);
    opacity: 0.35;
  }
  40% {
    transform: translateY(-7px);
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .loading-dots .dot {
    animation: none;
    opacity: 0.65;
  }
}
</style>
