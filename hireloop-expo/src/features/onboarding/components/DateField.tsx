import Ionicons from '@expo/vector-icons/Ionicons';
import React, {useState} from 'react';
import {Keyboard, StyleSheet, Text, View} from 'react-native';

import {FormFieldPressable} from '../../../components/forms/FormFieldPressable';
import {DATE_FIELD_PLACEHOLDER, formatIsoDateForDisplay} from './date-field.utils';
import {DatePickerCalendarModal} from './DatePickerCalendarModal';
import type {DateFieldProps} from './DateField.types';
import {FieldLabel} from './FormControls';

export type {DateFieldProps} from './DateField.types';
export {isoToLocalDate, localDateToIso} from './date-field.utils';

function displayDate(value: string): string {
  return formatIsoDateForDisplay(value);
}

export function DateField({label, value, onChange, required, error, disabled, tone = 'dark', minimumDate, maximumDate}: DateFieldProps) {
  const [open, setOpen] = useState(false);

  const openPicker = () => {
    if (disabled) return;
    Keyboard.dismiss();
    setOpen(true);
  };

  return (
    <View style={styles.group}>
      <FieldLabel label={label} required={required} tone={tone} />
      <FormFieldPressable
        active={open}
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${value ? displayDate(value) : `Belum dipilih. Format ${DATE_FIELD_PLACEHOLDER}`}`}
        accessibilityState={{disabled: Boolean(disabled), expanded: open}}
        containerStyle={styles.control}
        disabled={disabled}
        disabledContainerStyle={styles.disabled}
        error={Boolean(error)}
        errorContainerStyle={styles.errorBorder}
        onPress={openPicker}
      >
        <Text style={[styles.value, !value && styles.placeholder, disabled && styles.disabledText]}>{value ? displayDate(value) : DATE_FIELD_PLACEHOLDER}</Text>
        <View style={styles.iconButton}><Ionicons name="calendar-outline" size={21} color={disabled ? '#7A8190' : '#172036'} /></View>
      </FormFieldPressable>
      {error ? <Text style={[styles.error, tone === 'light' && styles.lightError]}>{error}</Text> : null}
      {open ? (
        <DatePickerCalendarModal
          label={label}
          maximumDate={maximumDate}
          minimumDate={minimumDate}
          onClose={() => setOpen(false)}
          onSelect={nextValue => {
            onChange(nextValue);
            setOpen(false);
          }}
          value={value}
          visible
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {gap: 8, marginBottom: 20},
  control: {minHeight: 54, borderRadius: 11, paddingLeft: 15, paddingRight: 7, borderColor: '#E0E5EC', flexDirection: 'row', alignItems: 'center'},
  value: {flex: 1, fontFamily: 'PlusJakartaSans_400Regular', color: '#111827', fontSize: 14},
  placeholder: {color: '#B6BCC7'},
  iconButton: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  disabled: {backgroundColor: '#D2CED0'},
  disabledText: {color: '#5E626B'},
  errorBorder: {borderColor: '#FF5B67'},
  lightError: {color: '#B91C1C'},
  error: {fontFamily: 'PlusJakartaSans_400Regular', color: '#FF8B93', fontSize: 11, lineHeight: 16},
});
