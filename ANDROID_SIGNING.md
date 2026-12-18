# Android release signing

The Admin build reads `admin.properties` from the Gradle user home under
`dearbasket-signing`. For CI, point `DEARBASKET_ADMIN_SIGNING_PROPERTIES`
at a private properties file. Keep both the file and keystore outside the checkout.

The file needs four Java properties.

| Name | Value |
| --- | --- |
| storeFile | Absolute path or filename relative to the properties file. Use forward slashes on Windows. |
| storePassword | Password for the keystore |
| keyAlias | Alias for this app's upload key |
| keyPassword | Password for the private key |

Back up the keystore and its credentials in secure storage. Use the same upload
certificate for subsequent releases. Check the certificate fingerprint against
the distribution account before submitting an update.

The Expo plugin applies signing during Android prebuild. If using an existing
generated Android directory without the signing script, run
`npx expo prebuild --platform android --no-install` and review the native diff.
Run `gradlew.bat :app:assembleRelease` or `gradlew.bat :app:bundleRelease`
from the Android directory. Verify the APK with
`apksigner verify --print-certs <apk>`. Build debug variants for local development.
