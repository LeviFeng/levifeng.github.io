---
title: When a C++ Constructor Changes from long to int
date: 2026-12-12
category: Engineering
summary: Trace an undefined reference through two static libraries and check the repair with a value just beyond INT_MAX.
cover: chip
---

I changed one parameter in a C++ constructor and rebuilt the library. The application still compiled. The AArch64 link stopped here.

```text
ld.lld: error: undefined symbol: Gauge::Gauge(long)
>>> referenced by consumer.cpp
>>>               consumer.o:(sample(long)) in archive libconsumer.a
```

The last line tells me where to start. The call lives inside a static library that was compiled before the change. I can read the exact name it asks for, right down to the last letter.

## Freeze the caller

I ran the example on x86-64 Linux with Bash and GNU binutils. I used GCC 14.2 for the native build and Zig 0.13.0 as a Clang driver for AArch64. The AArch64 executable ran under QEMU 10.0.13.

Start in an empty directory and use the same Bash session throughout. If you try both targets, give each one its own directory.

```bash
mkdir old new
cxx=(g++)
# Uncomment the next line for AArch64.
# cxx=(zig cc -target aarch64-linux-musl -O0 -g0)
```

Save the original class in `old/gauge.hpp`.

```cpp
#pragma once
struct Gauge {
    explicit Gauge(long input);
    long value;
};
```

The caller, `consumer.cpp`, constructs a gauge and reads back the value.

```cpp
#include "gauge.hpp"

long sample(long input) {
    return Gauge(input).value;
}
```

Compile that file once. From here on, treat `libconsumer.a` as a binary dependency.

```bash
"${cxx[@]}" -std=c++11 -Iold -c consumer.cpp -o consumer.o
ar rcs libconsumer.a consumer.o
```

The application, `main.cpp`, only sees `sample`. I gave it a value just outside the range of `int`. A value like 42 fits in both types and would let a lossy repair pass.

```cpp
#include <limits.h>
#include <stdio.h>

long sample(long);

int main() {
    static_assert(LONG_MAX > INT_MAX, "Need a wider long");
    const long input = static_cast<long>(INT_MAX) + 1;
    const long output = sample(input);
    printf("input=%ld output=%ld\n", input, output);
    return input == output ? 0 : 1;
}
```

Both Linux targets I tested use LP64, with a 32-bit `int` and a 64-bit `long`. The cast widens `INT_MAX` before the addition. Other data models can give `long` and `int` the same width. They're still distinct C++ types, though this particular range test needs a wider `long`.

## Change one parameter

Make the new header with a one-line edit. The data member stays a `long`.

```bash
sed 's/Gauge(long input)/Gauge(int input)/' old/gauge.hpp > new/gauge.hpp
```

Save the matching implementation as `new.cpp`.

```cpp
#include "gauge.hpp"

Gauge::Gauge(int input) : value(input) {}
```

Build the second archive and link the application. The last command should fail.

```bash
"${cxx[@]}" -std=c++11 -Inew -c new.cpp -o new.o
ar rcs libnew.a new.o
"${cxx[@]}" -std=c++11 -c main.cpp -o main.o
"${cxx[@]}" main.o libconsumer.a libnew.a -o app
```

On x86-64, GNU ld put the missing constructor on this line.

```text
consumer.cpp:(.text+0x1b): undefined reference to `Gauge::Gauge(long)'
```

I also reversed the two archives inside a group.

```bash
"${cxx[@]}" main.o -Wl,--start-group libnew.a libconsumer.a \
    -Wl,--end-group -o app
```

Both links exited with status 1 on each target. GNU ld searches grouped archives repeatedly. LLD already remembers symbols from earlier archives. The same `long` constructor was missing every time. [GNU ld archive groups](https://sourceware.org/binutils/docs/ld/Options.html) and [LLD archive handling](https://lld.llvm.org/ELF/warn_backrefs.html) explain the difference.

## Read the call site

I put the two symbol tables side by side. `-A` keeps the archive and object names on each line. `-C` makes the C++ names readable.

```bash
nm -A -C libconsumer.a libnew.a | grep Gauge
```

```text
libconsumer.a:consumer.o:                 U Gauge::Gauge(long)
libnew.a:new.o:0000000000000000 T Gauge::Gauge(int)
libnew.a:new.o:0000000000000000 T Gauge::Gauge(int)
```

`U` marks the reference the caller needs to resolve. Both `T` entries define code for the `int` constructor. To see why it appears twice, drop `-C`.

```bash
nm -A libconsumer.a libnew.a | grep Gauge
```

```text
libconsumer.a:consumer.o:                 U _ZN5GaugeC1El
libnew.a:new.o:0000000000000000 T _ZN5GaugeC1Ei
libnew.a:new.o:0000000000000000 T _ZN5GaugeC2Ei
```

In the [Itanium C++ ABI](https://itanium-cxx-abi.github.io/cxx-abi/abi.html), `C1` constructs a complete object and `C2` constructs a base subobject. They demangle to the same spelling here. Compare the two `C1` names. The final lowercase `l` encodes `long` and `i` encodes `int`.

On AArch64 I could follow the call one step further. The relocation tells the linker which symbol to use when it patches the branch instruction.

```bash
readelf -rW consumer.o | awk '/Gauge/ {print $3, $5}'
```

```text
R_AARCH64_CALL26 _ZN5GaugeC1El
```

The compiler chose that constructor when it saw the old header. A linker can search more archives for `_ZN5GaugeC1El`. It can't go back to `Gauge(input)` and choose a different overload.

Would it be safe to force these objects together? The new archive member can sit unused in this failed link. Pulling it into the same program as the old caller would give `Gauge` two different class definitions. Even with identical data members, that violates the [one-definition rule](https://eel.is/c++draft/basic.def.odr). A successful link alone can't tell us whether the headers agree.

## Relink the original caller

I wanted to keep the binary dependency and its full input range. I used the original header again and saved this implementation as `fixed.cpp`.

```cpp
#include "gauge.hpp"

Gauge::Gauge(long input) : value(input) {}
```

```bash
"${cxx[@]}" -std=c++11 -Iold -c fixed.cpp -o fixed.o
ar rcs libfixed.a fixed.o
nm -C libfixed.a | grep Gauge
"${cxx[@]}" main.o libconsumer.a libfixed.a -o repaired
readelf -h libconsumer.a libnew.a libfixed.a repaired |
    grep -E 'File:|Class:|Machine:'
```

The repaired library defines `Gauge::Gauge(long)` again. This rolls back the interface change. Any clients already compiled for the `int` version would still need that version of the library.

Both targets linked with their original `main.o` and `libconsumer.a`. On the cross build, `readelf` identified the object inside each archive and the executable as ELF64, machine AArch64.

Run `./repaired` for the native build. For the statically linked AArch64 build I ran `qemu-aarch64 ./repaired` on the x86-64 host. Both processes exited with status 0 and printed the same line.

```text
input=2147483648 output=2147483648
```

## What if I can rebuild the caller?

With the new header, `Gauge(input)` can compile because the compiler can convert the argument to `int`. I asked both compilers to treat conversion warnings as errors.

```bash
"${cxx[@]}" -std=c++11 -Inew -Werror=conversion \
    -fsyntax-only consumer.cpp
```

Clang caught the conversion in the AArch64 build. GCC pointed at `input` with this message.

```text
error: conversion from ‘long int’ to ‘int’ may change value [-Werror=conversion]
```

Rebuilding all callers with the new header makes sense if the interface really does accept only `int` values. Check the input against `INT_MIN` and `INT_MAX` before converting and give the caller a way to handle an out-of-range value.

Here the job of `sample` is to return the number I gave it. The first number above `INT_MAX` settles the choice. I need the `long` constructor.
