<template>
  <router-view :key="route.fullPath"></router-view>
</template>

<script setup>
import { onMounted, computed, ref } from 'vue'
import autofit from 'autofit.js'
import { useRoute } from 'vue-router'
const route = useRoute()
// onMounted(() => {
//   autofit.init({
//     designHeight: 1080,
//     designWidth: 1920,
//     renderDom: "#app",
//     resize: true
//   }, false)
// })
</script>