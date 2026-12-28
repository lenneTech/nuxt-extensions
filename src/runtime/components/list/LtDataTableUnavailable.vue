<script setup lang="ts">
/** Stands in for `<LtDataTable>` where Nuxt UI is missing or older than 4.13 */
defineOptions({ inheritAttrs: false });

throw new Error('[@lenne.tech/nuxt-extensions] <LtDataTable> needs @nuxt/ui 4.13 or newer. Update @nuxt/ui, or build the view yourself with useLtList().');
</script>

<template>
  <div />
</template>
