---
name: android-sdk-wsl
description: Set up the Android SDK in WSL, build an app with Gradle, install via adb on device/emulator. Load for Android, APK, Gradle, adb.
---

Goal: Build an Android app in WSL and get it onto a device or an emulator. Load the skill wsl-basics first and follow its rules (scripts, root instead of sudo, Linux home).

Way (most robust variant)
The build happens in WSL. Device or emulator run under WINDOWS, installation is done with the Windows adb. You copy the finished APK into the workspace. An emulator in WSL is only the emergency option (step 5).

1. Check (one script): java -version; ls -l /dev/kvm; echo $ANDROID_HOME; df -h ~; free -h. Read compileSdk and targetSdk in the project (build.gradle or build.gradle.kts), gradle/wrapper/gradle-wrapper.properties and the version of the Android Gradle plugin. From that follow the JDK (usually 17), SDK platform and build tools. Guess nothing.

2. Install
   - As root (wsl -u root): apt-get update; apt-get install -y openjdk-17-jdk-headless unzip curl ca-certificates rsync
   - From here on as a normal user (the SDK does not belong to root).
   - Command-line tools: get the current address with web_search/fetch_url from developer.android.com/studio (section "Command line tools only"). The version number in the file name changes: do not invent it.
     export ANDROID_HOME=$HOME/Android/Sdk
     mkdir -p $ANDROID_HOME/cmdline-tools && cd /tmp && curl -fL -o clt.zip "ADDRESS"
     unzip -q -o clt.zip -d $ANDROID_HOME/cmdline-tools
     rm -rf $ANDROID_HOME/cmdline-tools/latest && mv $ANDROID_HOME/cmdline-tools/cmdline-tools $ANDROID_HOME/cmdline-tools/latest
     The folder MUST be called cmdline-tools/latest, otherwise sdkmanager does not find the SDK.
   - Licences: first ask with ask_user whether the user accepts the Android SDK licences. Only on "Yes": yes | $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --licenses
   - Packages (NN from the project): sdkmanager "platform-tools" "platforms;android-NN" "build-tools;NN.0.0". Show the choice: sdkmanager --list | grep -E "platforms;|build-tools;" | head -30
   - Permanently in ~/.profile, only if not yet present (grep -q):
     export JAVA_HOME=$(dirname $(dirname $(readlink -f $(which javac))))
     export ANDROID_HOME=$HOME/Android/Sdk
     export PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools

3. Build the project
   - Copy it into the Linux home (Gradle is very slow on /mnt/c): rsync -a --exclude build --exclude .gradle --exclude node_modules /mnt/c/.../NAME/ ~/work/NAME/
   - local.properties in the Linux project: sdk.dir=/home/NAME/Android/Sdk (Linux path; the Windows file points to C:\ and does not fit here).
   - sed -i 's/\r$//' gradlew && chmod +x gradlew (CRLF and missing permissions are the most common start error).
   - ./gradlew assembleDebug --console=plain > build.log 2>&1 with timeout 1800. The first run downloads Gradle and dependencies and takes minutes. Afterwards read the end of build.log, for errors search "What went wrong".
   - Result: app/build/outputs/apk/debug/*.apk. Copy it into the workspace with cp.
   - Capacitor, Cordova, React Native: first npm install or npx cap sync in the project (skill node-npm), then build in the android/ folder.

4. Install and start (under Windows, without WSL)
   - check_tool adb. If it is missing: install_tool winget Google.PlatformTools (otherwise winget search platform-tools).
   - adb devices: the device must show "device". "unauthorized": the user confirms on the phone. USB debugging must be on.
   - adb install -r path\app-debug.apk. Start: adb shell monkey -p PACKAGENAME -c android.intent.category.LAUNCHER 1. Log: adb logcat -d -t 200 (always with -d, otherwise it runs endlessly).
   - Wireless: adb pair IP:PORT CODE (the phone shows the code under "Wireless debugging"), then adb connect IP:PORT.
   - Never mix two adb versions as servers (Windows and WSL): they end each other's server ("adb server version doesn't match"). Use only the Windows adb, or adb.exe from WSL.

5. Emulator in WSL (only if necessary)
   - Requirement: /dev/kvm exists (WSL2 with nested virtualisation). Otherwise it is unusably slow: use the emulator under Windows (Android Studio, Device Manager).
   - sdkmanager "emulator" "system-images;android-NN;google_apis;x86_64"; avdmanager create avd -n test -k "system-images;android-NN;google_apis;x86_64"
   - nohup emulator -avd test -no-window -no-audio -no-snapshot -gpu swiftshader_indirect > emu.log 2>&1 &
   - Check the boot in short calls: adb shell getprop sys.boot_completed (1 = done). Background processes may end as soon as no WSL session is open: if the emulator disappears, take the Windows route.

6. Error cheat sheet
- "JAVA_HOME is not set" or "Unsupported class file major version": wrong or missing JDK. Adjust JAVA_HOME to the version the project requires.
- "SDK location not found": local.properties missing or pointing wrong.
- "licences have not been accepted": licence step (with the user's consent).
- "bad interpreter ^M" or "Permission denied" for gradlew: see step 3.
- "Killed" or OutOfMemory: .wslconfig (skill wsl-basics) and in gradle.properties org.gradle.jvmargs=-Xmx3g.
- "No space left": df -h ~. Empty folders such as ~/.gradle only after asking.

Wrap-up: Give the path of the APK, the package name and whether the installation reported "Success".
