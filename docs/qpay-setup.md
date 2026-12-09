# [1.2] Payment Setup (QPay) — Manual Steps

erxes 3.0 is not yet linked to this repository (`erxes (3.0): NOT SET`). Configure QPay in the erxes admin once the instance is provisioned:

1. Open **Settings → Payments → Payment Methods → QPay**.
2. Enter the Gunju QPay merchant credentials (sandbox first, then production) — never hard-code credentials in the storefront repository.
3. Attach the QPay payment method to the **Gunju POS** and online storefront portal.
4. Confirm the published payment rule matches `gunju.mn`: *«Бүтээгдэхүүний төлбөр + хүргэлтийн төлбөрөө 100% төлснөөр таны захиалга баталгаажна.»*
