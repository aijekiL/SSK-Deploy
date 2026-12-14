<template>
  <svg aria-hidden="true" :style="getStyle">
    <use :xlink:href="symbolId" />
  </svg>
</template>

<script setup>
import { computed } from "vue";
const props = defineProps({
  name: {
    type: String,
    required: true
  },
  size: {
    type: String,
    default: "16"
  }
})
const getStyle = computed(() => {
  const { size } = props
  let s = `${size}`
  s = `${s.replace("px", "")}px`
  return {
    width: s,
    height: s
  }
})
const symbolId = computed(() => `#icon-svg-${props.name}`)
</script>
