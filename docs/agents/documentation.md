<!-- myskill:begin documentation content=71e1e509bab8 template=71e1e509bab8 -->
# Documentation examples

The rule: document the intention and the contract, never the implementation or what the types already say.

## TypeScript (TSDoc / JSDoc)

```ts
// Bad: restates the types and describes the internals
/**
 * Takes a string id, loops over the tasks and returns a Task or undefined.
 * @param {string} id - the id
 */

// Good: intention and contract
/**
 * Finds the task a reminder belongs to.
 * Returns `undefined` when the task was deleted in the meantime; callers should then drop the reminder.
 * @example
 * const task = findTaskForReminder(reminder.taskId);
 * if (!task) cancelReminder(reminder);
 */
```

## Python (Google style)

```python
# Bad
def charge(amount: int, currency: str) -> Receipt:
    """Charge function. Takes an int amount and a str currency, calls the gateway and returns a Receipt."""


# Good
def charge(amount: int, currency: str) -> Receipt:
    """Charge the customer's default payment method once.

    Args:
        amount: In the currency's minor unit (cents); must be positive.
        currency: ISO 4217 code, e.g. "EUR".

    Raises:
        PaymentDeclinedError: The provider declined; nothing was charged and retrying will not help.

    Example:
        receipt = charge(1999, "EUR")
    """
```

## Rust (rustdoc)

```rust
/// Reserves `quantity` items for an order so they cannot be sold twice.
///
/// # Errors
/// [`StockError::Insufficient`] if fewer than `quantity` items are available; nothing is reserved then.
///
/// # Examples
/// ```
/// let reservation = stock.reserve(item_id, 2)?;
/// ```
pub fn reserve(&mut self, item: ItemId, quantity: u32) -> Result<Reservation, StockError>
```

## Inline comments

```ts
// Bad: says what the code does
// increment retries
retries++;

// Good: says why
// The provider rate-limits bursts; back off before the third attempt instead of failing the import.
```
<!-- myskill:end documentation -->
