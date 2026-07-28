// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { CustomerSection } from "@/components/document/customer-section";

afterEach(cleanup);

const mexicoSample =
  "Colonia Murua calle camino viejo al Murua # 400-3 CP: 22455 entre chois y San Blas Tijuana Baja California México (52664)586- 86-72 - José Torres";

it("pastes chat details and merges only recognized fields", () => {
  const onChange = vi.fn();
  render(
    <CustomerSection
      buyer={{ company: "", address: "", email: "keep@example.com" }}
      customers={[]}
      onChange={onChange}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: "粘贴客户信息" }));
  fireEvent.change(screen.getByLabelText("客户信息原文"), {
    target: { value: mexicoSample },
  });
  fireEvent.click(screen.getByRole("button", { name: "识别并填入" }));

  expect(onChange).toHaveBeenCalledWith(
    expect.objectContaining({
      company: "",
      email: "keep@example.com",
      contact: "José Torres",
      phone: "+52 664 586 8672",
      country: "México",
      destination: "Tijuana, Baja California",
    }),
  );
  expect(screen.getByRole("status").textContent).toContain(
    "未识别：客户公司",
  );
});

it("does not modify the buyer when no useful details are found", () => {
  const onChange = vi.fn();
  render(
    <CustomerSection
      buyer={{ company: "Existing Buyer", address: "Old address" }}
      customers={[]}
      onChange={onChange}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: "粘贴客户信息" }));
  fireEvent.change(screen.getByLabelText("客户信息原文"), {
    target: { value: "好的，谢谢" },
  });
  fireEvent.click(screen.getByRole("button", { name: "识别并填入" }));

  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole("status").textContent).toContain(
    "未识别到有效客户信息",
  );
});

it("keeps recognized fields manually editable", () => {
  function ControlledCustomerSection() {
    const [buyer, setBuyer] = useState({ company: "Buyer", address: "" });
    return <CustomerSection buyer={buyer} customers={[]} onChange={setBuyer} />;
  }

  render(<ControlledCustomerSection />);
  fireEvent.click(screen.getByRole("button", { name: "粘贴客户信息" }));
  fireEvent.change(screen.getByLabelText("客户信息原文"), {
    target: { value: mexicoSample },
  });
  fireEvent.click(screen.getByRole("button", { name: "识别并填入" }));
  expect(screen.getByLabelText("联系人")).toHaveProperty("value", "José Torres");

  fireEvent.change(screen.getByLabelText("联系人"), {
    target: { value: "José T." },
  });
  expect(screen.getByLabelText("联系人")).toHaveProperty("value", "José T.");
});

it("warns about non-standard email without blocking editing", () => {
  function ControlledCustomerSection() {
    const [buyer, setBuyer] = useState({
      company: "Buyer",
      address: "London",
      email: "11",
    });
    return <CustomerSection buyer={buyer} customers={[]} onChange={setBuyer} />;
  }

  render(<ControlledCustomerSection />);

  expect(screen.getByText("邮箱格式可能不正确，请检查")).toBeTruthy();
  expect(screen.getByLabelText("邮箱").getAttribute("type")).toBeNull();

  fireEvent.change(screen.getByLabelText("邮箱"), {
    target: { value: "buyer@example.com" },
  });
  expect(screen.queryByText("邮箱格式可能不正确，请检查")).toBeNull();
});

it("does not warn for an empty email", () => {
  render(
    <CustomerSection
      buyer={{ company: "Buyer", address: "London", email: "" }}
      customers={[]}
      onChange={vi.fn()}
    />,
  );

  expect(screen.queryByText("邮箱格式可能不正确，请检查")).toBeNull();
});
