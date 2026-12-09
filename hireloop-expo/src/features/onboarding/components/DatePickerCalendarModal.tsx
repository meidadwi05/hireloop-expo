import Ionicons from '@expo/vector-icons/Ionicons';
import React, {useMemo, useRef, useState} from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions} from 'react-native';

import {
  buildCalendarCells,
  CALENDAR_MONTHS,
  CALENDAR_WEEKDAYS,
  calendarYearRange,
  isDateWithinRange,
  localDateKey,
} from '../../../components/forms/date-calendar.utils';
import {isoToLocalDate, localDateToIso} from './date-field.utils';

type OpenDropdown = 'month' | 'year' | null;

function resolvedInitialDate(value: string, minimumDate?: Date, maximumDate?: Date) {
  const selected = isoToLocalDate(value);
  if (selected && isDateWithinRange(selected, minimumDate, maximumDate)) return selected;
  const today = new Date();
  if (isDateWithinRange(today, minimumDate, maximumDate)) return today;
  return maximumDate ?? minimumDate ?? today;
}

function CalendarSelect({
  type,
  label,
  open,
  options,
  onOpen,
  onSelect,
}: {
  type: 'month' | 'year';
  label: string;
  open: boolean;
  options: {label: string; value: number}[];
  onOpen: () => void;
  onSelect: (value: number) => void;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const selectedIndex = Math.max(0, options.findIndex(option => option.label === label));

  return (
    <View style={[styles.selectWrap, type === 'month' ? styles.monthSelectWrap : styles.yearSelectWrap]}>
      <Pressable
        accessibilityLabel={`Pilih ${type === 'month' ? 'bulan' : 'tahun'}, saat ini ${label}`}
        accessibilityRole="button"
        accessibilityState={{expanded: open}}
        onPress={onOpen}
        style={({pressed}) => [styles.selectField, open && styles.selectFieldOpen, pressed && styles.pressed]}
        testID={`date-picker-${type}-select`}
      >
        {type === 'month' ? <Ionicons name="calendar-outline" size={17} color="#0051B5" /> : null}
        <Text maxFontSizeMultiplier={1.25} numberOfLines={1} style={styles.selectLabel}>{label}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={17} color="#0F172A" />
      </Pressable>

      {open ? (
        <View style={styles.dropdown} testID={`date-picker-${type}-dropdown`}>
          <ScrollView
            nestedScrollEnabled
            onLayout={() => scrollRef.current?.scrollTo({animated: false, y: Math.max(0, selectedIndex * 42 - 84)})}
            ref={scrollRef}
            showsVerticalScrollIndicator={false}
          >
            {options.map(option => {
              const active = option.label === label;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{selected: active}}
                  key={option.value}
                  onPress={() => onSelect(option.value)}
                  style={({pressed}) => [styles.dropdownOption, pressed && styles.dropdownOptionPressed]}
                  testID={`date-picker-${type}-option-${option.value}`}
                >
                  <Text maxFontSizeMultiplier={1.25} style={[styles.dropdownOptionText, active && styles.dropdownOptionTextActive]}>{option.label}</Text>
                  {active ? <Ionicons name="checkmark" size={16} color="#0066E6" /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

export function DatePickerCalendarModal({
  visible,
  label,
  value,
  minimumDate,
  maximumDate,
  onClose,
  onSelect,
}: {
  visible: boolean;
  label: string;
  value: string;
  minimumDate?: Date;
  maximumDate?: Date;
  onClose: () => void;
  onSelect: (value: string) => void;
}) {
  const {width} = useWindowDimensions();
  const compact = width < 360;
  const initialDate = useMemo(
    () => resolvedInitialDate(value, minimumDate, maximumDate),
    [maximumDate, minimumDate, value],
  );
  const [visibleMonth, setVisibleMonth] = useState(initialDate.getMonth());
  const [visibleYear, setVisibleYear] = useState(initialDate.getFullYear());
  const [openDropdown, setOpenDropdown] = useState<OpenDropdown>(null);
  const cells = useMemo(() => buildCalendarCells(visibleYear, visibleMonth), [visibleMonth, visibleYear]);
  const years = useMemo(
    () => calendarYearRange(minimumDate, maximumDate, initialDate),
    [initialDate, maximumDate, minimumDate],
  );
  const selectedKey = value || null;
  const today = useMemo(() => new Date(), []);
  const todayKey = localDateKey(today);
  const todayEnabled = isDateWithinRange(today, minimumDate, maximumDate);

  const chooseDate = (date: Date) => {
    if (!isDateWithinRange(date, minimumDate, maximumDate)) return;
    onSelect(localDateToIso(date));
  };

  return (
    <Modal animationType="fade" onRequestClose={onClose} statusBarTranslucent transparent visible={visible}>
      <View accessibilityViewIsModal style={styles.overlay} testID="date-picker-modal">
        <Pressable accessibilityLabel={`Tutup pilihan ${label}`} onPress={onClose} style={StyleSheet.absoluteFill} testID="date-picker-dismiss" />
        <View style={[styles.card, compact && styles.cardCompact]} testID="date-picker-card">
          {openDropdown ? <Pressable accessibilityLabel="Tutup dropdown kalender" onPress={() => setOpenDropdown(null)} style={styles.dropdownDismiss} /> : null}

          <View style={styles.header}>
            <CalendarSelect
              label={CALENDAR_MONTHS[visibleMonth]}
              onOpen={() => setOpenDropdown(current => current === 'month' ? null : 'month')}
              onSelect={month => {
                setVisibleMonth(month);
                setOpenDropdown(null);
              }}
              open={openDropdown === 'month'}
              options={CALENDAR_MONTHS.map((month, value) => ({label: month, value}))}
              type="month"
            />
            <CalendarSelect
              label={String(visibleYear)}
              onOpen={() => setOpenDropdown(current => current === 'year' ? null : 'year')}
              onSelect={year => {
                setVisibleYear(year);
                setOpenDropdown(null);
              }}
              open={openDropdown === 'year'}
              options={years.map(year => ({label: String(year), value: year}))}
              type="year"
            />
          </View>

          <View style={styles.weekdays}>
            {CALENDAR_WEEKDAYS.map(day => <Text key={day} maxFontSizeMultiplier={1.2} style={styles.weekday}>{day}</Text>)}
          </View>

          <View style={styles.grid}>
            {cells.map(cell => {
              const selected = selectedKey === cell.key;
              const isToday = todayKey === cell.key;
              const disabled = !isDateWithinRange(cell.date, minimumDate, maximumDate);
              return (
                <View key={cell.key} style={styles.cellSlot}>
                  <Pressable
                    accessibilityLabel={cell.date.toLocaleDateString('id-ID', {day: 'numeric', month: 'long', year: 'numeric'})}
                    accessibilityRole="button"
                    accessibilityState={{disabled, selected}}
                    disabled={disabled}
                    hitSlop={compact ? 3 : 1}
                    onPress={() => chooseDate(cell.date)}
                    style={({pressed}) => [
                      styles.dayButton,
                      isToday && !selected && styles.dayButtonToday,
                      selected && styles.dayButtonSelected,
                      pressed && !disabled && styles.dayButtonPressed,
                    ]}
                    testID={`date-picker-day-${cell.key}`}
                  >
                    <Text
                      maxFontSizeMultiplier={1.2}
                      style={[
                        styles.dayText,
                        !cell.inCurrentMonth && styles.dayTextMuted,
                        disabled && styles.dayTextDisabled,
                        selected && styles.dayTextSelected,
                      ]}
                    >
                      {cell.day}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>

          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{disabled: !todayEnabled}}
              disabled={!todayEnabled}
              hitSlop={8}
              onPress={() => chooseDate(today)}
              style={({pressed}) => [styles.todayButton, pressed && todayEnabled && styles.pressed]}
              testID="date-picker-today"
            >
              <Text style={[styles.todayText, !todayEnabled && styles.todayTextDisabled]}>Hari ini</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const shadow = {
  shadowColor: '#0F172A',
  shadowOffset: {width: 0, height: 10},
  shadowOpacity: 0.18,
  shadowRadius: 24,
  elevation: 12,
};

const styles = StyleSheet.create({
  overlay: {flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,23,42,0.55)', paddingHorizontal: 12, paddingVertical: 24},
  card: {...shadow, position: 'relative', width: '100%', maxWidth: 430, overflow: 'visible', borderWidth: 1, borderColor: '#D8E1EE', borderRadius: 22, backgroundColor: '#FFFFFF', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12},
  cardCompact: {paddingHorizontal: 14, borderRadius: 18},
  dropdownDismiss: {position: 'absolute', zIndex: 10, top: 76, right: 0, bottom: 0, left: 0},
  header: {zIndex: 20, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 17},
  selectWrap: {position: 'relative', zIndex: 30},
  monthSelectWrap: {width: '44%', minWidth: 136, maxWidth: 188, flexShrink: 1},
  yearSelectWrap: {width: '28%', minWidth: 94, maxWidth: 116, flexShrink: 0, marginLeft: 'auto'},
  selectField: {height: 54, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#CBD7E6', borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 12},
  selectFieldOpen: {borderColor: '#0066E6', borderWidth: 1.5},
  selectLabel: {flex: 1, minWidth: 0, fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13, color: '#0F172A'},
  dropdown: {...shadow, position: 'absolute', zIndex: 40, top: 59, right: 0, width: '100%', maxHeight: 230, overflow: 'hidden', borderWidth: 1, borderColor: '#CBD7E6', borderRadius: 12, backgroundColor: '#FFFFFF'},
  dropdownOption: {minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingHorizontal: 12},
  dropdownOptionPressed: {backgroundColor: '#EEF4FC'},
  dropdownOptionText: {fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, color: '#334155'},
  dropdownOptionTextActive: {fontFamily: 'PlusJakartaSans_600SemiBold', color: '#0066E6'},
  weekdays: {flexDirection: 'row', marginBottom: 5},
  weekday: {width: '14.2857%', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, lineHeight: 18, color: '#64748B', textAlign: 'center'},
  grid: {flexDirection: 'row', flexWrap: 'wrap'},
  cellSlot: {width: '14.2857%', alignItems: 'center', justifyContent: 'center'},
  dayButton: {width: '88%', maxWidth: 43, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent', borderRadius: 11},
  dayButtonSelected: {backgroundColor: '#EAF2FD'},
  dayButtonToday: {borderColor: '#0066E6', backgroundColor: '#F4F8FE'},
  dayButtonPressed: {backgroundColor: '#DCEAFB'},
  dayText: {fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13, lineHeight: 18, color: '#0F172A'},
  dayTextMuted: {color: '#C0C8D4'},
  dayTextDisabled: {color: '#D7DDE6'},
  dayTextSelected: {fontFamily: 'PlusJakartaSans_600SemiBold', color: '#0F172A'},
  footer: {minHeight: 48, alignItems: 'flex-end', justifyContent: 'flex-end', borderTopWidth: 1, borderTopColor: '#E2E8F0', marginTop: 10},
  todayButton: {minWidth: 64, minHeight: 42, alignItems: 'center', justifyContent: 'center'},
  todayText: {fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, color: '#3C587C'},
  todayTextDisabled: {color: '#B7C0CD'},
  pressed: {opacity: 0.72},
});
