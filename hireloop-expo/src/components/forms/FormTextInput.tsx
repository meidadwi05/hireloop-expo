import React, {useCallback, useRef} from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {FormFieldFrame} from './FormFieldFrame';

export type FormTextInputProps = Omit<TextInputProps, 'style'> & {
  containerStyle?: StyleProp<ViewStyle>;
  disabledContainerStyle?: StyleProp<ViewStyle>;
  error?: boolean;
  errorContainerStyle?: StyleProp<ViewStyle>;
  ellipsizePlaceholder?: boolean;
  fieldTestID?: string;
  focusedContainerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  leftAccessory?: React.ReactNode;
  placeholderStyle?: StyleProp<TextStyle>;
  rightAccessory?: React.ReactNode;
};

export const FormTextInput = React.forwardRef<TextInput, FormTextInputProps>(function FormTextInput({
  accessibilityState,
  containerStyle,
  disabledContainerStyle,
  editable = true,
  ellipsizePlaceholder = false,
  error = false,
  errorContainerStyle,
  fieldTestID,
  focusedContainerStyle,
  inputStyle,
  leftAccessory,
  maxFontSizeMultiplier = 1.5,
  onBlur,
  onFocus,
  placeholder,
  placeholderStyle,
  placeholderTextColor,
  rightAccessory,
  underlineColorAndroid = 'transparent',
  ...inputProps
}: FormTextInputProps, forwardedRef) {
  const inputRef = useRef<TextInput>(null);
  const disabled = editable === false;
  const inputValue = inputProps.value ?? inputProps.defaultValue ?? '';
  const showEllipsizedPlaceholder = ellipsizePlaceholder && Boolean(placeholder) && String(inputValue).length === 0;
  const assignInputRef = useCallback((input: TextInput | null) => {
    inputRef.current = input;
    if (typeof forwardedRef === 'function') forwardedRef(input);
    else if (forwardedRef) forwardedRef.current = input;
  }, [forwardedRef]);

  return (
    <FormFieldFrame
      accessible={false}
      activeContainerStyle={focusedContainerStyle}
      containerStyle={[styles.frame, containerStyle]}
      disabled={disabled}
      disabledContainerStyle={disabledContainerStyle}
      error={error}
      errorContainerStyle={errorContainerStyle}
      focusable={false}
      onPress={() => inputRef.current?.focus()}
      testID={fieldTestID}
    >
      {({setFocused}) => (
        <>
          {leftAccessory}
           {ellipsizePlaceholder ? (
             <View style={styles.inputSlot}>
               {showEllipsizedPlaceholder ? (
                 <View pointerEvents="none" style={styles.placeholderLayer}>
                   <Text
                     ellipsizeMode="tail"
                     maxFontSizeMultiplier={maxFontSizeMultiplier}
                     numberOfLines={1}
                     style={[styles.placeholderText, {color: placeholderTextColor}, placeholderStyle]}
                   >
                     {placeholder}
                   </Text>
                 </View>
               ) : null}
               <TextInput
                 {...inputProps}
                 ref={assignInputRef}
                 accessibilityState={{
                   ...accessibilityState,
                   disabled,
                 }}
                 editable={!disabled}
                 maxFontSizeMultiplier={maxFontSizeMultiplier}
                 onBlur={event => {
                   setFocused(false);
                   onBlur?.(event);
                 }}
                 onFocus={event => {
                   setFocused(true);
                   onFocus?.(event);
                 }}
                 placeholder=""
                 style={[styles.input, inputStyle]}
                 underlineColorAndroid={underlineColorAndroid}
               />
             </View>
           ) : (
             <TextInput
               {...inputProps}
               ref={assignInputRef}
               accessibilityState={{
                 ...accessibilityState,
                 disabled,
               }}
               editable={!disabled}
               maxFontSizeMultiplier={maxFontSizeMultiplier}
               onBlur={event => {
                 setFocused(false);
                 onBlur?.(event);
               }}
               onFocus={event => {
                 setFocused(true);
                 onFocus?.(event);
               }}
               placeholder={placeholder}
               placeholderTextColor={placeholderTextColor}
               style={[styles.input, inputStyle]}
               underlineColorAndroid={underlineColorAndroid}
             />
           )}
          {rightAccessory}
        </>
      )}
    </FormFieldFrame>
  );
});

const styles = StyleSheet.create({
  frame: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  input: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    flex: 1,
    minWidth: 0,
    outlineColor: 'transparent',
    outlineStyle: 'none' as never,
    outlineWidth: 0,
  } as TextStyle,
  inputSlot: {
    alignSelf: 'stretch',
    flex: 1,
    justifyContent: 'center',
    minWidth: 0,
  },
  placeholderLayer: {
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  placeholderText: {
    padding: 0,
  },
});
