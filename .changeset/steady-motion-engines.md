---
"@grenishrai/expressive": patch
---

Make the `emphasized` easing Material's real curve instead of a copy of `standard`. `theme export` writes it as an alias of `standard`, because W3C design tokens only allow cubic Béziers.
