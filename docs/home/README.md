# Tsonic

Tsonic is a programming language with the syntax of TypeScript. It has fixed-width numbers, ownership, destructors, higher-kinded types and code that runs in the compiler. It has no `any`, no prototypes and no implicit conversions.

This page shows the main parts of the language. The [handbook](/handbook/) explains each one, with its restrictions. The samples are compiled and run by the tests of this site, and the error messages are those of the compiler.

## Numbers have a size

There are eight integer types and two floating point types. Integer arithmetic wraps. `checked` makes overflow an error.

```ts run [next(255), nextOrFail(7)] = [0, 8]
export function next(x: uint8): uint8 {
    return x + 1;             // 255 becomes 0
}

export function nextOrFail(x: uint8): uint8 {
    return checked(x + 1);    // 255 throws
}
```

## Classes are values

Assigning a value copies it or moves it. It does not create a second name for the same object. A class that should have an identity is marked `@reference`.

```ts run example() = 1
class Point implements ImplicitlyCopyable {
    x: int32;
    y: int32;
    constructor(x: int32, y: int32) { this.x = x; this.y = y; }
}

export function example(): int32 {
    const a = new Point(1, 2);
    let b = a;
    b.x = 10;
    return a.x;               // 1
}
```

## A function says what it does to its arguments

A plain parameter can only be read. `mut<T>` can be changed, and the change is made to the caller's own variable or field. This works for numbers too.

```ts run example() = 42
class Pixel {
    red: int32;
    green: int32;
    constructor(red: int32, green: int32) { this.red = red; this.green = green; }
}

function brighten(channel: mut<int32>, by: int32): void {
    channel += by;
}

export function example(): int32 {
    let pixel = new Pixel(41, 7);
    brighten(pixel.red, 1);
    return pixel.red;         // 42
}
```

The compiler rejects two changes to the same place at once.

```ts fails ACCESS03
class Pixel {
    red: int32;
    green: int32;
    constructor(red: int32, green: int32) { this.red = red; this.green = green; }
}

function exchange(a: mut<int32>, b: mut<int32>): void {
    const old = a;
    a = b;
    b = old;
}

// ---
export function example(): void {
    let pixel = new Pixel(1, 2);
    exchange(pixel.red, pixel.green);
    exchange(pixel.red, pixel.red);
}
```

```errors
exchange(pixel.red, pixel.red);
                    ^ ACCESS03 Two parts of this statement use the same value, and one of them changes it or takes it away.
```

## Values have one owner

A parameter of type `owned<T>` takes the value away from the caller. After `move`, the old name cannot be used.

```ts fails LOCAL01
class Session {
    id: int32;
    constructor(id: int32) { this.id = id; }
}

function finish(session: owned<Session>): void {}

export function example(): int32 {
    const session = new Session(1);
    finish(move(session));
    return session.id;
}
```

```errors
return session.id;
       ^ LOCAL01 This binding may be uninitialized or already consumed.
```

## A function can return a place

`quieter` returns one of the two fields, not the number stored in it. The caller can then write to that field.

```ts run example() = 5
class Levels {
    left: int32;
    right: int32;
    constructor(left: int32, right: int32) { this.left = left; this.right = right; }
}

function quieter(levels: mut<Levels>): mut<int32> {
    return levels.left < levels.right ? levels.left : levels.right;
}

export function example(): int32 {
    let levels = new Levels(3, 8);
    let channel: mut<int32> = quieter(levels);
    channel += 2;
    return levels.left;       // 5
}
```

## Cleanup happens at the end of the scope

A method marked `@drop` runs when its owner goes out of scope, whether the function returns early, throws or reaches the end.

```ts run example() = 0
class Stats {
    open: int32;
    constructor() { this.open = 0; }
}

class Session {
    stats: mut<Stats>;

    constructor(stats: mut<Stats>) {
        stats.open += 1;
        this.stats = stats;
    }

    @drop
    close(this: mut<Session>): void { this.stats.open -= 1; }
}

function work(stats: mut<Stats>, stopEarly: boolean): void {
    const session = new Session(stats);
    if (stopEarly) return;    // close runs here
}                             // and here

export function example(): int32 {
    let stats = new Stats();
    work(stats, true);
    work(stats, false);
    return stats.open;        // 0
}
```

Some values have no sensible default ending. A transaction must be committed or rolled back. With `@finish`, forgetting to choose is an error.

```ts fails FINISH02
class Transaction {
    amount: int32;
    constructor(amount: int32) { this.amount = amount; }

    @finish commit(this: owned<Transaction>): void {}
    @finish rollback(this: owned<Transaction>): void {}
}

export function save(amount: int32, accept: boolean): void {
    const tx = new Transaction(amount);
    if (accept) move(tx).commit();
}
```

```errors
}
^ FINISH02 A value that somebody has to finish is lost here. Finish it or hand it on, on every path, also after an error or a cancellation.
```

## Types can take types that take types

`F` below is a generic type which has not been given its argument yet. TypeScript has no type parameter of this kind.

```ts run example(9) = 9
class Box<T> {
    item: T;
    constructor(item: owned<T>) { this.item = move(item); }
}

type Twice<F extends typefn<1>, T> = F<F<T>>;

export function example(n: int32): int32 {
    const nested: Twice<Box, int32> = new Box<Box<int32>>(new Box<int32>(n));
    return nested.item.item;
}
```

## Types can take numbers

A matrix can carry its size in its type. Multiplying two matrices whose sizes do not fit is then a compile error.

```ts fails CALL06
class Matrix<Rows extends comptime<uint32>, Cols extends comptime<uint32>> {}

function product<A extends comptime<uint32>, B extends comptime<uint32>, C extends comptime<uint32>>(
    left: Matrix<A, B>, right: Matrix<B, C>): Matrix<A, C> {
    return new Matrix<A, C>();
}

export function example(): void {
    const a = new Matrix<2, 3>();
    const b = new Matrix<3, 4>();
    const good = product(a, b);
    const bad = product(b, a);
}
```

```errors
const bad = product(b, a);
                       ^ CALL06 The type arguments cannot be worked out from this call, or two inputs contradict each other.
```

## Ordinary functions can run in the compiler

```ts run [example(), first()] = [144, 0]
function square(n: uint32): uint32 { return n * n; }

const size: uint32 = square(8);
type Tile = float32[size];                // an array of exactly 64 elements

export function example(): uint32 {
    return comptime(square(12));          // the output contains 144
}
// ---
export function first(): float32 {
    const tile: Tile = new float32[size]();
    return tile[0];
}
```

## Lists and fixed arrays

`T[]` is a list that can grow. `T[3]` always has three elements, and they are part of the value that contains it. `for…of` goes over both, and over texts and maps.

```ts run example() = 12
export function example(): int32 {
    let list: int32[] = [1, 2];
    list.add(3);
    const fixed: int32[3] = [1, 2, 3];
    let sum: int32 = 0;
    for (const value of list) sum += value;
    for (const value of fixed) sum += value;
    return sum;
}
```

## Objects without a class

An object literal has a type of its own, with exactly the fields that are written. The type of a result can be left out.

```ts run example() = "Mira is 55"
function person(name: string, age: int32) {
    return { name, age };
}

export function example(): string {
    const mira = person("Mira", 55);
    return `${mira.name} is ${mira.age}`;
}
```

## Unions can be tested by type

`is<T>` works on any member of a union, including two number types. `_` stands for any type argument.

```ts run example() = "a boxed int32"
class Circle {
    radius: float64;
    constructor(radius: float64) { this.radius = radius; }
}

class Box<T> {
    item: T;
    constructor(item: owned<T>) { this.item = move(item); }
}

function kind(value: Circle | Box<int32> | Box<boolean> | null): string {
    if (value === null) return "nothing";
    if (is<Circle>(value)) return "a circle";
    if (is<Box<int32>>(value)) return "a boxed int32";
    return "some other box";
}

export function example(): string {
    return kind(new Box<int32>(1));
}
```

`has` asks for fields instead of a name. A `switch` goes over the members of a union, and the compiler refuses it if one is missing.

```ts run [example(true), example(false)] = ["a cat", "9 years old"]
class Cat {
    lives: int32;
    constructor(lives: int32) { this.lives = lives; }
}

function describe(value: Cat | { age: int32 } | null): string {
    switch (value) {
        case is<Cat>:             return "a cat";
        case has<{ age: int32 }>: return `${value.age} years old`;
        case null:                return "nobody";
    }
}

export function example(cat: boolean): string {
    return cat ? describe(new Cat(9)) : describe({ age: 9 });
}
```

## Operators can be defined

```ts run example() = 0.75
class Stereo {
    left: float64;
    right: float64;
    constructor(left: float64, right: float64) { this.left = left; this.right = right; }

    static [operators.add](a: Stereo, b: Stereo): Stereo {
        return new Stereo(a.left + b.left, a.right + b.right);
    }
}

export function example(): float64 {
    const mixed = new Stereo(0.25, 0.5) + new Stereo(0.5, 0.25);
    return mixed.left;        // 0.75
}
```

## Sharing is explicit

`Shared<T>` allows several owners. The value is cleaned up when the last one goes. `Weak<T>` can look at the value without keeping it alive.

```ts run [example(false), example(true)] = [7, -1]
function read(source: Weak<Atomic<int32>>): int32 {
    const live = source.upgrade();
    if (live === null) return -1;
    return live.value.load();
}

function release(owner: owned<Shared<Atomic<int32>>>): void {}

export function example(finished: boolean): int32 {
    const owner = new Shared<Atomic<int32>>(new Atomic<int32>(7));
    const watcher = owner.weak();
    if (finished) release(move(owner));
    return read(watcher);     // 7, or -1 after the last owner is gone
}
```

A `Mutex<T>` owns the value it protects, so the value cannot be reached without the lock. The compiler also rejects a lock held across an `await`.

```ts fails SUSPEND03
async function wait(): Task<int32> { return 1; }

export async function update(total: owned<Mutex<int32>>): Task<int32> {
    using guard = total.lock();
    await wait();
    return 0;
}
```

```errors
await wait();
^ SUSPEND03 Something that is borrowed or locked here cannot stay so while the function waits.
```

## Libraries of the platform

The JavaScript compiler reads the types of installed npm packages. A program can import them directly and use each declaration that has a form in Tsonic. A use of any other declaration gives `LINK10` with the reason. A small native file can wrap the operation. No particular package or behavior on loading or calling is guaranteed.

The prefix `node:` always selects a Tsonic library, normally `@tsonic/node-js`. In this example `readFileSync` comes from that library and `MarkdownIt` from the installed npm package.

```ts sketch
import { readFileSync } from "node:fs";
import { MarkdownIt } from "markdown-it";
```

## Status

Tsonic is under development. The compiler is written in Tsonic and compiles itself. Programs compile to JavaScript modules for Node. Targets for .NET and Mojo come later.
