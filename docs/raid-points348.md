# Review and correct virtual raid points

The DKP controls change the same personal balances that raiders spend on loot lots. An adjustment can affect future raids. It does not grant a seat, change Discord roles, send a message or enable spending in a raid. A regular attendance award still opens spending for that occurrence.

## Open the tool

- **Olympus Forever Discord** — Open `/raid hub` → **Raid history**, select a started event, then choose **Raid operations** → **DKP adjustments**. In private replies use **Choose an action** to confirm, cancel or review the ledger.
- **Olympus website** — Open the event in the raid planner, then choose **Raid operations** → **Roster and attendance** → **DKP adjustments**.

You need current organizer access and either High Council or site administrator authority. The tool rechecks these privileges at confirmation. Use a regular guild event that has started, remains scheduled and is still retained. Private raid-team events, cancelled events and expired records are excluded.

Choose **Points standings** for a private, read-only ranking of this event’s eligible attendees by their current wallet balances. Equal balances share a place. Each line includes the original roster row number for use on the adjustment form.

## Preview a batch

1. Check the numbered list. It includes eligible **Yes** signups with an accepted seat for that start time and an officer's **Present** record. Observed attendance alone does not qualify. New adjustments require attendance recording to be enabled and 1–40 eligible attendees. With more than 40, the tool declines the adjustment instead of silently dropping people.
2. Choose **Preview DKP adjustment**. Enter the operation, amount, row numbers (such as `1,3,5`) or `all`, and one reason from `correction`, `bonus`, `decay`, `share` or `season`. Reasons are categories. Keep private notes out of these fields.
3. Review each name, current balance, new balance and difference. Use **Cancel** if a name or amount is unclear. **Confirm adjustment** applies all changed balances together. A preview expires within three minutes. Reopen the tool after any roster or balance change.
4. Save the displayed batch reference if needed. If a response is interrupted, check **Review adjustment ledger** before making another adjustment. A fresh preview can authorize another credit.

| Operation | Amount | Effect on selected balances |
| --- | --- | --- |
| `add` | 1–10,000 whole points | Credits that many points to each attendee. |
| `subtract` | 1–10,000 whole points | Debits that many points from each attendee. |
| `set` | 0–10,000 whole points | Sets each balance to this value. Use `0` to reset only the selected wallets. |
| `multiply` | 0–10 with up to two decimal places | Multiplies each balance and rounds down. A factor of `1.50` takes 5 points to 7. |
| `split` | 1–400,000 whole points | Divides one pot evenly, with one extra point per person in displayed row order until the remainder is gone. A pot of 11 for rows 1 and 3 gives 6 to row 1 and 5 to row 3, regardless of input order. |

Each changed wallet must gain or lose no more than 10,000 points. No wallet may go negative. A split must provide at least one point per person. Any violation stops the whole batch. Unchanged balances produce no receipt.

## Review and reverse

Open **Review adjustment ledger** on the original occurrence, choose the batch, verify the changes and original receipts, then select **Confirm reversal**. A reversal appends the opposite changes to current balances. Later transactions stay intact. A batch can be reversed once. Spending that would make the reversal overdraw a wallet prevents the entire undo. If an entry is unavailable or access changes, reopen the event and review its status before acting.

Raiders see their own entries in **My raid points** in Discord or **My points history** on the website. Personal receipts and the balance remain after the event expires. The event-specific review window ends with the retained occurrence. An account erasure clears that participant's wallet and removes their recorder attribution from other wallets. A later preview can include only surviving receipts. The temporary lookup stores a signed event-to-batch reference and expiry, without participant names, account IDs or balances.

These controls do not reset the entire server, import Raid-Helper wallets, publish a leaderboard or issue rewards outside a qualifying raid.
