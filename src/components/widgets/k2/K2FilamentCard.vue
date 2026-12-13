<template>
  <collapsable-card
    :title="$t('app.k2.title.filament')"
    icon="$filament"
    draggable
    layout-path="dashboard.k2-filament-card"
  >
    <v-card-text class="k2-filament">
      <v-alert
        v-if="!deviceReady"
        dense
        text
        type="info"
      >
        {{ $t('app.k2.msg.unavailable') }}
      </v-alert>
      <div v-else-if="!device.slots.length">
        {{ $t('app.k2.msg.no_slots') }}
      </div>
      <template v-else>
        <div
          v-if="units.length"
          class="k2-units mb-3"
        >
          <button
            v-for="unit in units"
            :key="unit.id"
            type="button"
            class="k2-unit"
            :aria-pressed="unit.id === activeUnit?.id"
            :disabled="sending"
            @click="selectUnit(unit.id)"
          >
            <strong>{{ $t('app.k2.label.unit', { id: unit.id }) }}</strong>
            <span
              class="k2-dots"
              aria-hidden="true"
            >
              <span
                v-for="{ label, slot } in unit.positions"
                :key="label"
                :class="{ 'k2-vacant': !slot?.occupied }"
                :style="{ backgroundColor: slot?.occupied ? slot.color : undefined }"
              />
            </span>
            <span
              v-if="unit.humidity != null"
              class="k2-humidity"
              :title="$t('app.k2.label.humidity').toString()"
            >
              <v-icon small>$mmuHumidity</v-icon>{{ unit.humidity }}%
            </span>
          </button>
        </div>
        <div class="k2-slots">
          <div
            v-for="{ label, slot } in positions"
            :key="label"
            class="k2-slot"
            :class="{ 'k2-selected': !!slot && selectedSlot === slot }"
          >
            <button
              v-if="slot && !slot.external && slot.revision"
              type="button"
              class="k2-label k2-scan"
              :title="scanTitle(slot)"
              :aria-label="$t('app.k2.label.scan', { slot: label }).toString()"
              :disabled="!canScan(slot)"
              @click="openDialog(slot, true)"
            >
              <svg
                viewBox="0 0 44 44"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M40 22a18 18 0 1 1-5-12l-7-1m7 1V3" />
              </svg>
              {{ label }}
            </button>
            <span
              v-else
              class="k2-label"
            >{{ label }}</span>
            <button
              type="button"
              class="k2-select"
              :aria-pressed="!!slot && selectedSlot === slot"
              :title="slot?.occupied && slot.has_color !== false ? slot.color : undefined"
              :aria-label="$t('app.k2.label.select', { slot: label }).toString()"
              :disabled="sending || !slot?.occupied"
              @click="selectSlot(slot)"
            >
              <span
                class="k2-spool"
                aria-hidden="true"
                :class="{
                  'k2-vacant': !slot?.occupied,
                  'k2-unknown': slot?.occupied && slot.percent == null
                }"
                :style="spoolStyle(slot)"
              />
              <strong>{{ slot?.occupied ? slot.material : $t('app.k2.label.empty') }}</strong>
              <span
                v-if="slot?.occupied && slot.percent != null"
                class="k2-remaining"
              >{{ slot.percent }}%</span>
              <span
                v-if="slot?.occupied && slot.name"
                class="k2-name"
              >{{ slot.name }}</span>
            </button>
            <button
              v-if="slot && (slot.revision || slot.occupied)"
              type="button"
              class="k2-action"
              :title="dialogTitle(slot, label)"
              :aria-label="dialogTitle(slot, label)"
              :disabled="sending || (!slot.source && !slot.occupied)"
              @click="openDialog(slot)"
            >
              <v-icon size="21">
                {{ slot.source === 'rfid' ? '$eye' : slot.revision ? '$pencil' : '$mmuError' }}
              </v-icon>
            </button>
          </div>
        </div>
        <div class="k2-footer my-3">
          <span role="status">
            <template v-if="device.pending">{{ $t('app.k2.msg.pending') }}</template>
            <template v-else-if="!idle">{{ $t('app.k2.msg.busy') }}</template>
            <template v-else-if="selectedSlot">
              <strong>{{ selectedSlot.external ? $t('app.k2.label.external') : selectedSlot.label }}</strong>
              · {{ selectedSlot.name || selectedSlot.material }}
            </template>
            <template v-else>{{ $t('app.k2.msg.select_slot') }}</template>
          </span>
        </div>
        <div class="k2-footer">
          <app-btn
            color="primary"
            :disabled="!canMove"
            :loading="sending"
            @click="move('feed')"
          >
            {{ $t('app.k2.btn.load') }}
          </app-btn>
          <app-btn
            :disabled="!canMove"
            :loading="sending"
            @click="move('retract')"
          >
            {{ $t('app.k2.btn.unload') }}
          </app-btn>
          <span
            v-if="device.auto_refill !== null"
            class="k2-refill text-caption"
          >
            {{ $t('app.k2.label.auto_refill') }}:
            {{ $t(device.auto_refill ? 'app.general.label.on' : 'app.general.label.off') }}
          </span>
        </div>
        <k2-slot-dialog
          v-if="dialogSlot"
          :spool="dialogSlot"
          :scan="scan"
          :enabled="scan ? canScan(dialogSlot) : idle && !sending"
          @close="target = null"
          @submit="submit"
        />
      </template>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import K2DeviceMixin from '@/mixins/k2-device'
import { SocketActions } from '@/api/socketActions'
import K2SlotDialog from './K2SlotDialog.vue'
import type { K2FilamentAction, K2Slot } from '@/store/k2Device/types'
import { getCfsUnits, sameFilament, sameSlot, spoolStyle } from '@/util/k2-filament'

@Component({ components: { K2SlotDialog } })
export default class K2FilamentCard extends Mixins(K2DeviceMixin) {
  unitId: number | null = null
  selected: K2Slot | null = null
  target: K2Slot | null = null
  scan = false

  get dialogSlot () {
    const target = this.target
    if (!target || !this.deviceReady) return
    return this.positions.find(({ slot }) => slot && sameSlot(slot, target))?.slot
  }

  @Watch('dialogSlot')
  onDialogSlotChange () {
    if (!this.dialogSlot) this.target = null
  }

  canScan (slot: K2Slot) {
    return !!(slot.source && slot.revision && !slot.external && this.device.can_scan && this.idle && !this.sending)
  }

  scanTitle (slot: K2Slot) {
    return this.canScan(slot)
      ? this.$t('app.k2.label.scan', { slot: slot.label }).toString()
      : this.$t('app.k2.msg.path').toString()
  }

  dialogTitle (slot: K2Slot, label: string) {
    return this.$t(slot.revision && slot.source !== 'rfid' ? 'app.k2.label.edit' : 'app.k2.label.details', { slot: label }).toString()
  }

  openDialog (slot: K2Slot, scan = false) {
    this.scan = scan
    this.target = slot
  }

  submit (command: K2FilamentAction) {
    const slot = this.dialogSlot
    if (!slot || !this.idle || this.sending) return
    if (command.action === 'scan') {
      if (!this.canScan(slot)) return
    } else {
      if (slot.source !== 'manual' || (command.action !== 'edit' && command.action !== 'clear')) return
      if (command.action === 'clear' && !slot.can_clear) return
    }
    this.target = null
    return this.sendDeviceCommand(() => SocketActions.serverK2DeviceFilament(
      slot.box_id, slot.slot_id, command
    ))
  }

  get units () {
    return getCfsUnits(this.device.slots)
  }

  get activeUnit () {
    return this.units.find(unit => unit.id === this.unitId) ?? this.units[0]
  }

  get positions () {
    const external = this.device.slots.find(slot => slot.external)
    return [
      { label: this.$t('app.k2.label.external').toString(), slot: external },
      ...(this.activeUnit?.positions ?? [])
    ]
  }

  get selectedSlot () {
    const selected = this.selected
    if (!selected || !this.deviceReady) return
    return this.positions.find(({ slot }) => slot && sameFilament(slot, selected))?.slot
  }

  get idle () {
    const state = this.$typedState.printer.printer.print_stats?.state
    return this.device.can_feed && !this.device.pending && !this.printerBusy &&
      (state === 'standby' || state === 'complete' || state === 'cancelled')
  }

  get canMove () {
    return !!this.selectedSlot && this.idle && !this.sending
  }

  spoolStyle = spoolStyle

  selectUnit (id: number) {
    if (this.activeUnit?.id === id) return
    this.unitId = id
    this.selectSlot()
  }

  selectSlot (slot?: K2Slot) {
    this.selected = slot?.occupied ? slot : null
    this.target = null
  }

  @Watch('selectedSlot')
  onSlotChange () {
    if (!this.selectedSlot) this.selectSlot()
  }

  @Watch('units', { immediate: true })
  onUnitsChange () {
    if (!this.units.some(unit => unit.id === this.unitId)) {
      this.unitId = this.activeUnit?.id ?? null
    }
  }

  async move (action: 'feed' | 'retract') {
    const slot = this.selectedSlot
    if (!this.canMove || !slot) return
    // Load/unload run macros that heat, cut and move the toolhead: always ask first.
    const confirmed = await this.$confirm(
      this.$t(`app.k2.msg.confirm_${action === 'feed' ? 'load' : 'unload'}`, { slot: slot.label }).toString(),
      { title: this.$tc('app.general.label.confirm'), color: 'card-heading', icon: '$error' }
    )
    const current = this.selectedSlot
    if (!confirmed || !this.canMove || !current || !sameFilament(current, slot)) return
    return this.sendDeviceCommand(() => SocketActions.serverK2DeviceFilament(
      slot.box_id, slot.slot_id, { action, revision: slot.revision }
    ))
  }
}
</script>

<style scoped>
.k2-filament {
  container-type: inline-size;
  --k2-border: rgba(128, 128, 128, .35);
}
.k2-units, .k2-slots { display: grid; gap: 8px; }
.k2-units { grid-template-columns: repeat(auto-fit, minmax(min(155px, 100%), 1fr)); }
.k2-unit, .k2-slot {
  color: inherit;
  border: 1px solid var(--k2-border);
  border-radius: 6px;
  min-width: 0;
}
.k2-unit {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 8px 4px;
}
.k2-unit[aria-pressed="true"], .k2-selected {
  border-color: var(--v-primary-base);
  box-shadow: inset 0 0 0 1px var(--v-primary-base);
  background: rgba(128, 128, 128, .1);
}
.k2-unit[aria-pressed="true"] strong, .k2-selected .k2-label { color: var(--v-primary-base); }
.k2-unit:focus-visible, .k2-slot button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.k2-unit:enabled:hover, .k2-slot button:enabled:hover { background: rgba(128, 128, 128, .16); }
.k2-humidity { font-size: 12px; }
.k2-dots, .k2-humidity { display: inline-flex; align-items: center; gap: 3px; }
.k2-dots span, .k2-spool {
  display: inline-block;
  border-radius: 50%;
  border: 1px solid #999;
  width: 10px;
  height: 10px;
}
.k2-vacant { background: linear-gradient(120deg, transparent 47%, #999 48% 52%, transparent 53%); }
.k2-slots { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.k2-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4px;
  text-align: center;
  overflow-wrap: anywhere;
  line-height: 1.3;
  gap: 4px;
}
.k2-slot:only-child { grid-column: 1 / -1; }
.k2-slot:first-child { border-style: dashed; }
.k2-slot button { color: inherit; border-radius: 6px; }
.k2-slot button:disabled { opacity: .58; cursor: default; }
.k2-select { display: flex; flex-direction: column; align-items: center; width: 100%; gap: 4px; }
.k2-label { display: grid; align-items: center; height: 44px; font-weight: 600; }
.k2-scan { position: relative; width: min(44px, 100%); }
.k2-scan svg { position: absolute; width: 100%; }
.k2-action { margin-top: auto; width: min(44px, 100%); height: 38px; }
.k2-action:disabled { opacity: .35; }
.k2-spool {
  display: grid;
  place-items: center;
  width: min(85%, 68px);
  height: auto;
  aspect-ratio: 1;
  margin-bottom: 6px;
  border-width: 2px;
}
.k2-spool:not(.k2-vacant) {
  background: conic-gradient(var(--k2-filament) var(--k2-remaining), var(--k2-track) 0);
}
/* Only the outer ring measures remaining filament. The face always shows its color. */
.k2-spool:not(.k2-vacant)::before {
  content: '';
  grid-area: 1 / 1;
  width: 78%;
  aspect-ratio: 1;
  background: var(--k2-filament);
  border-radius: 50%;
  box-shadow: 0 0 0 1px #888, 0 0 0 2px #303236;
}
.k2-spool:not(.k2-vacant)::after {
  content: '';
  grid-area: 1 / 1;
  width: 28%;
  aspect-ratio: 1;
  background: #373737;
  border: 1px solid #999;
  border-radius: 50%;
}
.k2-spool.k2-unknown {
  border-style: dashed;
  background: transparent;
}
.k2-spool.k2-unknown::after {
  content: '?';
  display: grid;
  place-items: center;
  width: 42%;
  font-weight: bold;
  color: white;
}
.k2-name, .k2-remaining { font-size: 12px; }
.k2-name { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.k2-footer { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; overflow-wrap: anywhere; }
.k2-refill { margin-left: auto; }
@container (max-width: 650px) {
  .k2-units { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .k2-unit:only-child { grid-column: 1 / -1; }
  .k2-unit { gap: 6px; font-size: 12px; }
  .k2-slots { gap: 4px; }
  .k2-slot { padding: 8px 2px; font-size: 12px; }
}
@container (max-width: 420px) {
  .k2-name { display: none; }
  .k2-dots { gap: 2px; }
  .k2-dots span { width: 8px; height: 8px; }
  .k2-humidity { gap: 0; }
  .k2-slot { font-size: 11px; }
  .k2-unit { gap: 4px; white-space: nowrap; }
  .k2-unit .k2-humidity { font-size: 11px; }
}
@container (max-width: 325px) {
  .k2-unit { display: grid; grid-template-columns: auto auto; column-gap: 10px; padding: 4px; }
  .k2-dots { grid-row: 2; grid-column: 1 / -1; justify-content: center; gap: 6px; }
  .k2-select:disabled strong { font-size: 10px; letter-spacing: 0; }
  .k2-refill { margin-left: 0; }
}
</style>
