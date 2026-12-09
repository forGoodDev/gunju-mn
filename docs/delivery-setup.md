# [1.4] Delivery Zones, Fees, and Order Statuses — Manual Steps

The storefront displays the published delivery zones and fees from `gunju.mn`:

| Zone | Area | Fee | Free threshold |
|---|---|---|---|
| Баруун бүс | Орбитын тойрог | 7,000 ₮ | — |
| Зүүн бүс | Амгалан, Шархад хүртэл | 7,000 ₮ | — |
| Урд бүс | Нисэх хүртэл | 7,000 ₮ | — |
| Хойд бүс | 7 буудал хүртэл | 7,000 ₮ | — |
| Орон нутаг | Орон нутгийн унаанд тавьж өгнө | 7,000 ₮ | 200,000 ₮+ |

Published delivery window: **24–72 hours** after payment confirmation.

## erxes Admin Configuration
1. Open **Settings → Sales → POS → Gunju POS → Delivery config** and enter the 5 zones and fees above.
2. Open **Settings → Sales → Deals → Gunju order pipeline → Stages** and configure order statuses (New → Paid → Packed → Out for Delivery → Delivered → Cancelled).
