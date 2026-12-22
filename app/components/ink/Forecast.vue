<script setup lang="ts">
// The coming days as a printed table, beside Ink's lead story
const { upcoming } = useForecast()
</script>

<template>
  <section v-if="upcoming.length" class="ink-forecast">
    <h2 class="ink-forecast__title">The week's weather</h2>
    <table class="ink-forecast__table">
      <tbody>
        <tr v-for="day in upcoming.slice(0, 5)" :key="day.key">
          <th scope="row">{{ day.label }}</th>
          <td><AppIcon :name="conditionIcon(day.condition, day.pod)" :size="22" /></td>
          <td class="ink-forecast__rain">{{ day.pop >= 30 ? `${day.pop}% rain` : day.condition.main.toLowerCase() }}</td>
          <td>{{ day.high }}°</td>
          <td class="ink-forecast__low">{{ day.low }}°</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<style scoped>
.ink-forecast {
  padding-left: 1.6rem;
  color: var(--ink-100);
}

.ink-forecast__title {
  padding-bottom: 0.4rem;
  border-bottom: 1px solid var(--ink-100);
  font-size: var(--text-xl);
  font-weight: 600;
}

.ink-forecast__table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-base);
  font-variant-numeric: tabular-nums;

  th,
  td {
    height: 2.6rem;
    border-bottom: 1px solid var(--ink-20);
    text-align: right;
    vertical-align: middle;
  }

  th {
    font-weight: 600;
    text-align: left;
  }

  span {
    display: block;
    margin-left: auto;
  }
}

.ink-forecast__table .ink-forecast__rain {
  padding-left: 0.5rem;
  font-style: italic;
  text-align: left;
}

.ink-forecast__low {
  color: var(--ink-60);
}

@container (width < 42rem) {
  .ink-forecast {
    padding: 0;
  }
}
</style>
