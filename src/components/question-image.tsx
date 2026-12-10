import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QUESTION_IMAGES } from '../data/images';
import { useTheme } from '../lib/theme';

const ZOOM = [1, 1.5, 2, 3];

export function hasQuestionImage(id: string): boolean {
  return id in QUESTION_IMAGES;
}

/** Abbildung aus der Original-IHK-Prüfung. Antippen öffnet die Vollbild-Ansicht mit Zoom. */
export function QuestionImage({ id, maxHeight = 280 }: { id: string; maxHeight?: number }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const img = QUESTION_IMAGES[id];
  if (!img) return null;
  const { src } = img;
  const ratio = img.w && img.h ? img.w / img.h : 4 / 3;
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="imagebutton"
        accessibilityLabel="Abbildung aus der Prüfung vergrößern"
        style={{ borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: t.border, backgroundColor: '#fff' }}
      >
        <Image source={src} resizeMode="contain" style={{ width: '100%', aspectRatio: ratio, maxHeight }} />
        <View
          style={{
            position: 'absolute',
            right: 8,
            bottom: 8,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            backgroundColor: 'rgba(19,33,61,0.75)',
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 5,
          }}
        >
          <Ionicons name="expand" size={14} color="#fff" />
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>Vergrößern</Text>
        </View>
      </Pressable>
      {open ? <Zoomed src={src} ratio={ratio} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function Zoomed({ src, ratio, onClose }: { src: number; ratio: number; onClose: () => void }) {
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [z, setZ] = useState(0);
  const zoom = ZOOM[z];
  const availW = win.width - 24;
  const availH = win.height - insets.top - insets.bottom - 120;
  // Grundgröße: passt komplett auf den Bildschirm; Zoom vergrößert, gescrollt wird in beide Richtungen.
  const baseW = Math.min(availW, availH * ratio);
  const imgW = baseW * zoom;
  const imgH = imgW / ratio;
  return (
    <Modal visible animationType="fade" transparent onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <View style={{ flex: 1, backgroundColor: '#050A14', paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12 }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Abbildung · {Math.round(zoom * 100)} %</Text>
          <Pressable onPress={onClose} accessibilityLabel="Schließen" hitSlop={12}>
            <Ionicons name="close" size={28} color="#fff" />
          </Pressable>
        </View>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          maximumZoomScale={4}
          minimumZoomScale={1}
          pinchGestureEnabled
          bouncesZoom
        >
          <ScrollView horizontal contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 }}>
            <Pressable onPress={() => setZ((z + 1) % ZOOM.length)} style={{ backgroundColor: '#fff', borderRadius: 8 }}>
              <Image source={src} resizeMode="contain" style={{ width: imgW, height: imgH }} />
            </Pressable>
          </ScrollView>
        </ScrollView>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 14, padding: 14 }}>
          <ZoomButton icon="remove" disabled={z === 0} onPress={() => setZ(Math.max(0, z - 1))} />
          <ZoomButton icon="refresh" disabled={z === 0} onPress={() => setZ(0)} />
          <ZoomButton icon="add" disabled={z === ZOOM.length - 1} onPress={() => setZ(Math.min(ZOOM.length - 1, z + 1))} />
        </View>
      </View>
    </Modal>
  );
}

function ZoomButton({ icon, disabled, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 }}
    >
      <Ionicons name={icon} size={26} color="#fff" />
    </Pressable>
  );
}
