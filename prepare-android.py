#!/usr/bin/env python3
"""Applique les réglages du jeu au projet Android généré par `npx cap add android`.
Idempotent : on peut le relancer sans danger. S'arrête avec une erreur si un motif attendu est introuvable."""
import sys

MANIFEST = 'android/app/src/main/AndroidManifest.xml'
STRINGS = 'android/app/src/main/res/values/strings.xml'


def must_replace(text, old, new, label):
    if new in text:
        return text
    if old not in text:
        sys.exit(f"ERREUR : motif introuvable pour « {label} » dans le fichier généré.")
    return text.replace(old, new, 1)


m = open(MANIFEST, encoding='utf-8').read()
m = must_replace(
    m,
    'xmlns:android="http://schemas.android.com/apk/res/android">',
    'xmlns:android="http://schemas.android.com/apk/res/android"\n    xmlns:tools="http://schemas.android.com/tools">',
    'espace de noms tools')
if 'com.google.android.gms.ads.APPLICATION_ID' not in m:
    m = must_replace(
        m, '<activity',
        '<meta-data\n            android:name="com.google.android.gms.ads.APPLICATION_ID"\n            android:value="@string/admob_app_id" />\n\n        <activity',
        'identifiant AdMob')
m = must_replace(
    m, 'android:launchMode="singleTask"',
    'android:screenOrientation="portrait"\n            android:launchMode="singleTask"',
    'orientation portrait') if 'screenOrientation' not in m else m
if 'permission.AD_ID' not in m:
    m = must_replace(
        m, '<uses-permission android:name="android.permission.INTERNET" />',
        '<uses-permission android:name="android.permission.INTERNET" />\n    <!-- Application familiale : pas d\'identifiant publicitaire -->\n    <uses-permission android:name="com.google.android.gms.permission.AD_ID" tools:node="remove" />',
        'retrait AD_ID')
open(MANIFEST, 'w', encoding='utf-8').write(m)

s = open(STRINGS, encoding='utf-8').read()
if 'admob_app_id' not in s:
    s = must_replace(
        s, '</resources>',
        '    <!-- Identifiant de TEST de Google. Remplacez-le par votre identifiant d\'application AdMob avant la publication. -->\n    <string name="admob_app_id">ca-app-pub-3940256099942544~3347511713</string>\n</resources>',
        'chaîne admob_app_id')
open(STRINGS, 'w', encoding='utf-8').write(s)
print('Projet Android préparé.')
