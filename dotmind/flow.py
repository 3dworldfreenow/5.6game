"""Flow matching: the training loss and the sampler."""
import torch
import torch.nn.functional as F

from .tokenizer import PAD


def flow_loss(model, pictures, tokens, drop_text=0.1):
    """Mix picture and noise, then ask the model for the direction to the picture.

    Some captions are blanked so the model also learns to draw without text,
    which guidance needs when sampling.
    """
    b = len(pictures)
    blank = torch.rand(b, device=tokens.device) < drop_text
    tokens = tokens.masked_fill(blank[:, None], PAD)
    noise = torch.randn_like(pictures)
    t = torch.rand(b, device=pictures.device)
    mix = t.view(-1, *[1] * (pictures.ndim - 1))
    guess = model((1 - mix) * noise + mix * pictures, t, tokens)
    return F.mse_loss(guess.float(), pictures - noise)


@torch.no_grad()
def sample(model, tokens, shape=(3, 16, 16), steps=16, guidance=2.0, generator=None):
    """Turns noise into RGB in `steps` moves. Higher guidance follows the text harder."""
    device = tokens.device
    b = len(tokens)
    x = torch.randn(b, *shape, generator=generator, device=device)
    both = torch.cat([tokens, torch.full_like(tokens, PAD)])
    for i in range(steps):
        t = torch.full((2 * b,), i / steps, device=device)
        with_text, without = model(torch.cat([x, x]), t, both).chunk(2)
        x = x + (without + guidance * (with_text - without)) / steps
    return x.clamp(-1, 1)
