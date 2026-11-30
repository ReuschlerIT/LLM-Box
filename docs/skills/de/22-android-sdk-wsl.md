---
name: android-sdk-wsl
description: Android-SDK in WSL einrichten, App mit Gradle bauen, per adb auf Gerät/Emulator bringen. Laden bei Android, APK, Gradle, adb.
---

Ziel: Eine Android-App in WSL bauen und auf ein Gerät oder einen Emulator bringen. Lade zuerst den Skill wsl-grundlagen und halte dich an seine Regeln (Skripte, root statt sudo, Linux-Home).

Weg (robusteste Variante)
Gebaut wird in WSL. Gerät oder Emulator laufen unter WINDOWS, installiert wird mit dem Windows-adb. Die fertige APK kopierst du in den Workspace. Ein Emulator in WSL ist nur der Notfall (Schritt 5).

1. Prüfen (ein Skript): java -version; ls -l /dev/kvm; echo $ANDROID_HOME; df -h ~; free -h. Lies im Projekt compileSdk und targetSdk (build.gradle oder build.gradle.kts), gradle/wrapper/gradle-wrapper.properties und die Version des Android-Gradle-Plugins. Daraus ergeben sich JDK (meist 17), SDK-Plattform und Build-Tools. Nichts raten.

2. Installieren
   - Als root (wsl -u root): apt-get update; apt-get install -y openjdk-17-jdk-headless unzip curl ca-certificates rsync
   - Ab hier als normaler Benutzer (das SDK gehört nicht root).
   - Kommandozeilen-Tools: Hole die aktuelle Adresse mit web_search/fetch_url von developer.android.com/studio (Abschnitt "Command line tools only"). Die Versionsnummer im Dateinamen ändert sich: erfinde sie nicht.
     export ANDROID_HOME=$HOME/Android/Sdk
     mkdir -p $ANDROID_HOME/cmdline-tools && cd /tmp && curl -fL -o clt.zip "ADRESSE"
     unzip -q -o clt.zip -d $ANDROID_HOME/cmdline-tools
     rm -rf $ANDROID_HOME/cmdline-tools/latest && mv $ANDROID_HOME/cmdline-tools/cmdline-tools $ANDROID_HOME/cmdline-tools/latest
     Der Ordner MUSS cmdline-tools/latest heißen, sonst findet sdkmanager das SDK nicht.
   - Lizenzen: Frage vorher mit ask_user, ob der Nutzer die Android-SDK-Lizenzen akzeptiert. Nur bei "Ja": yes | $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --licenses
   - Pakete (NN aus dem Projekt): sdkmanager "platform-tools" "platforms;android-NN" "build-tools;NN.0.0". Auswahl ansehen: sdkmanager --list | grep -E "platforms;|build-tools;" | head -30
   - Dauerhaft in ~/.profile, nur wenn noch nicht vorhanden (grep -q):
     export JAVA_HOME=$(dirname $(dirname $(readlink -f $(which javac))))
     export ANDROID_HOME=$HOME/Android/Sdk
     export PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools

3. Projekt bauen
   - Ins Linux-Home kopieren (auf /mnt/c ist Gradle sehr langsam): rsync -a --exclude build --exclude .gradle --exclude node_modules /mnt/c/.../NAME/ ~/work/NAME/
   - local.properties im Linux-Projekt: sdk.dir=/home/NAME/Android/Sdk (Linux-Pfad; die Windows-Datei zeigt auf C:\ und passt hier nicht).
   - sed -i 's/\r$//' gradlew && chmod +x gradlew (CRLF und fehlende Rechte sind der häufigste Startfehler).
   - ./gradlew assembleDebug --console=plain > build.log 2>&1 mit timeout 1800. Der erste Lauf lädt Gradle und Abhängigkeiten und dauert Minuten. Lies danach das Ende von build.log, bei Fehlern suche "What went wrong".
   - Ergebnis: app/build/outputs/apk/debug/*.apk. Mit cp in den Workspace kopieren.
   - Capacitor, Cordova, React Native: zuerst im Projekt npm install bzw. npx cap sync (Skill node-npm), dann im Ordner android/ bauen.

4. Installieren und starten (unter Windows, ohne WSL)
   - check_tool adb. Fehlt es: install_tool winget Google.PlatformTools (sonst winget search platform-tools).
   - adb devices: Das Gerät muss "device" zeigen. "unauthorized": Der Nutzer bestätigt am Telefon. USB-Debugging muss an sein.
   - adb install -r pfad\app-debug.apk. Starten: adb shell monkey -p PAKETNAME -c android.intent.category.LAUNCHER 1. Log: adb logcat -d -t 200 (immer mit -d, sonst läuft es endlos).
   - Drahtlos: adb pair IP:PORT CODE (Code zeigt das Telefon unter "Drahtloses Debugging"), dann adb connect IP:PORT.
   - Nie zwei adb-Versionen als Server mischen (Windows und WSL): sie beenden gegenseitig ihren Server ("adb server version doesn't match"). Nutze nur das Windows-adb, oder aus WSL adb.exe.

5. Emulator in WSL (nur wenn nötig)
   - Voraussetzung: /dev/kvm existiert (WSL2 mit verschachtelter Virtualisierung). Sonst ist er unbrauchbar langsam: nimm den Emulator unter Windows (Android Studio, Device Manager).
   - sdkmanager "emulator" "system-images;android-NN;google_apis;x86_64"; avdmanager create avd -n test -k "system-images;android-NN;google_apis;x86_64"
   - nohup emulator -avd test -no-window -no-audio -no-snapshot -gpu swiftshader_indirect > emu.log 2>&1 &
   - Boot in kurzen Aufrufen prüfen: adb shell getprop sys.boot_completed (1 = fertig). Hintergrundprozesse können enden, sobald keine WSL-Sitzung offen ist: Verschwindet der Emulator, nimm den Windows-Weg.

6. Fehler-Spickzettel
- "JAVA_HOME is not set" oder "Unsupported class file major version": falsches oder fehlendes JDK. Passe JAVA_HOME an die vom Projekt verlangte Version an.
- "SDK location not found": local.properties fehlt oder zeigt falsch.
- "licences have not been accepted": Lizenzschritt (mit Zustimmung des Nutzers).
- "bad interpreter ^M" oder "Permission denied" bei gradlew: siehe Schritt 3.
- "Killed" oder OutOfMemory: .wslconfig (Skill wsl-grundlagen) und in gradle.properties org.gradle.jvmargs=-Xmx3g.
- "No space left": df -h ~. Ordner wie ~/.gradle nur nach Rückfrage leeren.

Abschluss: Nenne den Pfad der APK, den Paketnamen und ob die Installation "Success" meldete.
